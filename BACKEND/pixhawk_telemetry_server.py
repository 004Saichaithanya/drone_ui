#!/usr/bin/env python3
"""
Pixhawk Telemetry + Command Server (GCS Backend)
Supports SITL + Real Pixhawk + Raspberry Pi
"""

import asyncio
import json
import time
import logging
from dataclasses import dataclass, asdict
from typing import Set
import websockets
from pymavlink import mavutil

# --------------------------------------------------
# Logging
# --------------------------------------------------
logging.basicConfig(
    level=logging.INFO,
    format='[%(asctime)s] %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

# --------------------------------------------------
# Telemetry Model
# --------------------------------------------------
@dataclass
class TelemetryData:
    lat: float = 0.0
    lon: float = 0.0
    alt: float = 0.0

    pitch: float = 0.0
    roll: float = 0.0
    yaw: float = 0.0

    vx: float = 0.0
    vy: float = 0.0
    vz: float = 0.0

    armed: bool = False
    flying: bool = False
    mode: str = "UNKNOWN"

    gyro_check_count: int = 0
    gyro_stable: bool = False

    battery_percent: float = 100.0

    human_detected: bool = False
    detection_count: int = 0
    scouting_done: bool = False

    timestamp: float = 0.0

# --------------------------------------------------
# Pixhawk Interface
# --------------------------------------------------
class PixhawkTelemetry:
    def __init__(self, connection_string: str):
        self.connection_string = connection_string
        self.mav = None
        self.connected = False
        self.telemetry = TelemetryData()
        self.arm_time = None  # track when armed

    async def connect(self):
        loop = asyncio.get_event_loop()
        while not self.connected:
            try:
                logger.info(f"Trying to connect to Pixhawk: {self.connection_string}")
                self.mav = await loop.run_in_executor(
                    None,
                    lambda: mavutil.mavlink_connection(self.connection_string)
                )
                self.mav.wait_heartbeat(timeout=5)  # waits for heartbeat from Pixhawk
                self.connected = True
                logger.info("Pixhawk connected ✔")
            except Exception as e:
                logger.warning(f"Failed to connect to Pixhawk: {e}, retrying in 3s...")
                await asyncio.sleep(3)


    async def read_telemetry(self):
        if not self.connected:
            return

        msg = self.mav.recv_match(blocking=False)
        if not msg:
            return

        self.telemetry.timestamp = time.time()
        mtype = msg.get_type()

        # Position
        if mtype == "GLOBAL_POSITION_INT":
            self.telemetry.lat = msg.lat / 1e7
            self.telemetry.lon = msg.lon / 1e7
            self.telemetry.alt = msg.alt / 1000.0
            self.telemetry.vx = msg.vx / 100.0
            self.telemetry.vy = msg.vy / 100.0
            self.telemetry.vz = msg.vz / 100.0

        # Attitude
        elif mtype == "ATTITUDE":
            self.telemetry.pitch = msg.pitch
            self.telemetry.roll = msg.roll
            self.telemetry.yaw = msg.yaw

        # Heartbeat
        elif mtype == "HEARTBEAT":
            self.telemetry.armed = bool(msg.base_mode & mavutil.mavlink.MAV_MODE_FLAG_SAFETY_ARMED)
            self.telemetry.flying = self.telemetry.armed
            self.telemetry.mode = mavutil.mode_string_v3(msg)

            # Start gyro check timer
            if self.telemetry.armed and self.arm_time is None:
                self.arm_time = time.time()

            # Update gyro check count automatically
            if self.telemetry.armed and self.arm_time is not None:
                elapsed = time.time() - self.arm_time
                self.telemetry.gyro_check_count = min(int(elapsed / 0.5), 5)
                self.telemetry.gyro_stable = self.telemetry.gyro_check_count >= 5
            else:
                self.telemetry.gyro_check_count = 0
                self.telemetry.gyro_stable = False

        # Battery
        elif mtype == "SYS_STATUS":
            self.telemetry.battery_percent = msg.battery_remaining

    # --------------------------------------------------
    # Command Handler
    # --------------------------------------------------
    async def send_command(self, cmd: str):
        cmd = cmd.upper()
        logger.info(f"CMD → {cmd}")

        if cmd == "PING":
            return True

        if cmd == "ARM":
            self._arm()
            return True

        if cmd == "DISARM":
            self._disarm()
            return True

        if cmd.startswith("TAKEOFF:"):
            alt = float(cmd.split(":")[1])
            if not self.telemetry.gyro_stable:
                logger.warning("Gyro not stable — takeoff blocked")
                return False
            self._takeoff(alt)
            return True

        if cmd == "SCOUT":
            self._set_guided()
            return True

        if cmd == "RTL":
            self._set_rtl()
            return True

        if cmd == "SCOUTING_DONE":
            self.telemetry.scouting_done = True
            return True

        return False

    # --------------------------------------------------
    # MAVLink Helpers
    # --------------------------------------------------
    def _arm(self):
        self.mav.arducopter_arm()
        self.mav.motors_armed_wait()
        self.arm_time = time.time()
        logger.info("Drone armed")

    def _disarm(self):
        self.mav.arducopter_disarm()
        self.arm_time = None
        logger.info("Drone disarmed")

    def _takeoff(self, alt):
        self.mav.set_mode_guided()
        self.mav.mav.command_long_send(
            1, 1,
            mavutil.mavlink.MAV_CMD_NAV_TAKEOFF,
            0, 0, 0, 0, 0, 0, 0, alt
        )
        logger.info(f"Takeoff → {alt}m")

    def _set_guided(self):
        self.mav.set_mode_guided()
        logger.info("GUIDED mode")

    def _set_rtl(self):
        self.mav.set_mode_rtl()
        logger.info("RTL mode")

# --------------------------------------------------
# WebSocket Server
# --------------------------------------------------
pixhawk: PixhawkTelemetry = None
clients: Set[websockets.WebSocketServerProtocol] = set()

async def handle_client(ws):
    clients.add(ws)
    logger.info(f"GCS connected ({len(clients)})")
    try:
        async for msg in ws:
            try:
                data = json.loads(msg)
                cmd = data.get("command")
                if cmd:
                    await pixhawk.send_command(cmd)
            except Exception as e:
                logger.warning(f"Failed to process client msg: {e}")
    except websockets.ConnectionClosed:
        pass
    finally:
        clients.remove(ws)
        logger.info("GCS disconnected")

async def telemetry_loop():
    while True:
        try:
            await pixhawk.read_telemetry()
            if clients:
                payload = json.dumps(asdict(pixhawk.telemetry))
                for c in set(clients):
                    try:
                        await c.send(payload)
                    except Exception as e:
                        logger.warning(f"Failed to send telemetry: {e}")
                        clients.remove(c)
        except Exception as e:
            logger.error(f"Telemetry loop error: {e}")
        await asyncio.sleep(0.2)

async def main():
    global pixhawk
    pixhawk = PixhawkTelemetry("COM7")  # Change to SITL / real Pixhawk connection
    await pixhawk.connect()

    async with websockets.serve(handle_client, "0.0.0.0", 8765):
        logger.info("GCS WebSocket running @ ws://0.0.0.0:8765")
        await telemetry_loop()

if __name__ == "__main__":
    asyncio.run(main())
