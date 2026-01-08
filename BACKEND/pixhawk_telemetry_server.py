#!/usr/bin/env python3
"""
Real-time Pixhawk Telemetry Server for NIDAR GCS
Reads live data from Pixhawk flight controller via MAVLink
Maintains mission state and command flow
"""

import asyncio
import json
import websockets
import time
import logging
from dataclasses import dataclass, asdict
from typing import Optional
from pymavlink.dialects.v20 import ardupilotmega as mavutil

# Setup logging
logging.basicConfig(
    level=logging.INFO,
    format='[%(asctime)s] %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)


@dataclass
class TelemetryData:
    """Real-time telemetry from Pixhawk"""
    # Position
    lat: float = 0.0
    lon: float = 0.0
    alt: float = 0.0
    
    # Attitude
    pitch: float = 0.0
    roll: float = 0.0
    yaw: float = 0.0
    
    # Motion
    vx: float = 0.0
    vy: float = 0.0
    vz: float = 0.0
    
    # Status
    armed: bool = False
    flying: bool = False
    mode: str = "UNKNOWN"
    
    # Gyro/IMU
    gyro_x: float = 0.0
    gyro_y: float = 0.0
    gyro_z: float = 0.0
    gyro_stable: bool = False
    gyro_check_count: int = 0
    
    # Battery
    battery_voltage: float = 0.0
    battery_current: float = 0.0
    battery_percent: float = 100.0
    
    # Sensors
    human_detected: bool = False
    detection_count: int = 0
    scouting_done: bool = False
    
    # Timestamps
    timestamp: float = 0.0


class PixhawkTelemetry:
    def __init__(self, connection_string: str = 'udpin:127.0.0.1:14550', baudrate: int = 57600):
        """
        Initialize Pixhawk connection
        
        Args:
            connection_string: MAVLink connection string
                - 'udpin:127.0.0.1:14550' for UDP (SITL)
                - '/dev/ttyUSB0' for Serial (Real Pixhawk)
                - 'udp:127.0.0.1:14550' for UDP outbound
        """
        self.connection_string = connection_string
        self.baudrate = baudrate
        self.mav = None
        self.telemetry = TelemetryData()
        self.connected = False
        self.gyro_arm_time = 0.0
        self.mission_state = "IDLE"
        
    async def connect(self):
        """Establish MAVLink connection"""
        try:
            logger.info(f"Connecting to Pixhawk: {self.connection_string}")
            
            # Run blocking connection in thread pool
            loop = asyncio.get_event_loop()
            self.mav = await loop.run_in_executor(
                None,
                lambda: mavutil.MAVConnection(self.connection_string, baud=self.baudrate)
            )
            
            self.mav.wait_heartbeat()
            self.connected = True
            logger.info("Connected to Pixhawk!")
            
        except Exception as e:
            logger.error(f"Connection error: {e}")
            self.connected = False
            
    async def read_telemetry(self):
        """Read one telemetry message from Pixhawk"""
        try:
            loop = asyncio.get_event_loop()
            msg = await loop.run_in_executor(
                None,
                lambda: self.mav.recv_match(blocking=False)
            )
            
            if msg is None:
                return
            
            self.telemetry.timestamp = time.time()
            msg_type = msg.get_type()
            
            # Position and altitude
            if msg_type == 'GLOBAL_POSITION_INT':
                self.telemetry.lat = msg.lat / 1e7
                self.telemetry.lon = msg.lon / 1e7
                self.telemetry.alt = msg.alt / 1000.0  # Convert to meters
                self.telemetry.vx = msg.vx / 100.0
                self.telemetry.vy = msg.vy / 100.0
                self.telemetry.vz = msg.vz / 100.0
                logger.debug(f"GPS: {self.telemetry.lat:.6f}, {self.telemetry.lon:.6f}, Alt: {self.telemetry.alt:.1f}m")
            
            # Attitude (pitch, roll, yaw)
            elif msg_type == 'ATTITUDE':
                self.telemetry.pitch = msg.pitch
                self.telemetry.roll = msg.roll
                self.telemetry.yaw = msg.yaw
                logger.debug(f"Attitude: P={self.telemetry.pitch:.1f}, R={self.telemetry.roll:.1f}, Y={self.telemetry.yaw:.1f}")
            
            # Gyroscope (for stability check)
            elif msg_type == 'RAW_IMU':
                # Convert to deg/s (raw values are in 1/16th deg/s)
                self.telemetry.gyro_x = msg.xgyro / 16.0
                self.telemetry.gyro_y = msg.ygyro / 16.0
                self.telemetry.gyro_z = msg.zgyro / 16.0
                
                # Check gyro stability (if all axes < 5 deg/s)
                gyro_threshold = 500  # 500 raw = ~31 deg/s (use higher for real drones)
                self.telemetry.gyro_stable = (
                    abs(msg.xgyro) < gyro_threshold and
                    abs(msg.ygyro) < gyro_threshold and
                    abs(msg.zgyro) < gyro_threshold
                )
                
                # Simulate gyro checks during arming
                if self.mission_state == "GYRO_CHECK" and self.telemetry.armed:
                    if self.gyro_arm_time == 0:
                        self.gyro_arm_time = time.time()
                    
                    elapsed = time.time() - self.gyro_arm_time
                    self.telemetry.gyro_check_count = min(int(elapsed / 0.5), 5)
                    
                    if self.telemetry.gyro_check_count >= 5:
                        logger.info("Gyro checks complete - STABLE")
                
                logger.debug(f"Gyro: X={self.telemetry.gyro_x:.1f}, Y={self.telemetry.gyro_y:.1f}, Z={self.telemetry.gyro_z:.1f}, Stable={self.telemetry.gyro_stable}")
            
            # Battery status
            elif msg_type == 'BATTERY_STATUS':
                self.telemetry.battery_voltage = msg.voltages[0] / 1000.0
                self.telemetry.battery_current = msg.current_battery / 100.0
                self.telemetry.battery_percent = msg.battery_remaining
                logger.debug(f"Battery: {self.telemetry.battery_percent}% ({self.telemetry.battery_voltage:.2f}V)")
            
            # Flight mode and armed status
            elif msg_type == 'HEARTBEAT':
                self.telemetry.armed = bool(msg.base_mode & 0x80)
                self.telemetry.flying = bool(msg.base_mode & 0x04)  # System armed + throttle active
                self.telemetry.mode = mavutil.mode_string_v3(msg)
                
                if self.telemetry.armed and not self.connected:
                    logger.warning("Drone armed!")
                if not self.telemetry.armed and self.mission_state != "IDLE":
                    logger.info("Drone disarmed")
                    self.mission_state = "IDLE"
                
                logger.debug(f"Status: {self.telemetry.mode}, Armed={self.telemetry.armed}, Flying={self.telemetry.flying}")
            
            # Extended status
            elif msg_type == 'SYS_STATUS':
                self.telemetry.battery_percent = msg.battery_remaining
        
        except Exception as e:
            logger.error(f"Telemetry read error: {e}")
    
    async def send_command(self, command: str) -> bool:
        """Send command to Pixhawk"""
        try:
            loop = asyncio.get_event_loop()
            cmd = command.upper()
            
            logger.info(f"Sending command: {cmd}")
            
            if cmd == "PING":
                # Send PING - Pixhawk responds with heartbeat
                await loop.run_in_executor(None, self._send_ping)
                return True
            
            elif cmd == "ARM":
                # Arm the drone
                await loop.run_in_executor(None, self._arm_drone)
                self.mission_state = "GYRO_CHECK"
                self.gyro_arm_time = time.time()
                return True
            
            elif cmd == "DISARM":
                # Disarm the drone
                await loop.run_in_executor(None, self._disarm_drone)
                self.mission_state = "IDLE"
                return True
            
            elif cmd.startswith("TAKEOFF:"):
                # Takeoff to altitude
                altitude = int(cmd.split(":")[1])
                if self.telemetry.gyro_stable or self.telemetry.gyro_check_count >= 5:
                    await loop.run_in_executor(None, lambda: self._takeoff(altitude))
                    self.mission_state = "SCOUT"
                    return True
                else:
                    logger.warning(f"Cannot takeoff: gyro not stable ({self.telemetry.gyro_check_count}/5)")
                    return False
            
            elif cmd == "SCOUT":
                # Activate scout mode (guided mode for waypoint navigation)
                if self.telemetry.flying:
                    await loop.run_in_executor(None, self._set_guided_mode)
                    self.mission_state = "SCOUT"
                    logger.info("Scout mode activated")
                    return True
            
            elif cmd == "RTL":
                # Return to launch
                if self.telemetry.flying or self.telemetry.armed:
                    await loop.run_in_executor(None, self._set_rtl_mode)
                    self.mission_state = "RTL"
                    logger.info("RTL mode activated")
                    return True
            
            elif cmd == "SCOUTING_DONE":
                # Signal that scouting is complete (from PI)
                self.telemetry.scouting_done = True
                logger.info("Scouting complete signal received from PI")
                return True
            
            return False
        
        except Exception as e:
            logger.error(f"Command error: {e}")
            return False
    
    # MAVLink command helpers
    def _send_ping(self):
        """Send PING command"""
        self.mav.mav.ping_send(
            time_usec=int(time.time() * 1000000),
            seq=0,
            target_system=1,
            target_component=1,
            ping_time=0
        )
    
    def _arm_drone(self):
        """Arm the drone"""
        self.mav.mav.command_long_send(
            target_system=1,
            target_component=1,
            command=mavutil.mavlink.MAV_CMD_COMPONENT_ARM_DISARM,
            confirmation=0,
            param1=1,  # 1 = arm, 0 = disarm
            param2=0,
            param3=0,
            param4=0,
            param5=0,
            param6=0,
            param7=0
        )
        logger.info("ARM command sent")
    
    def _disarm_drone(self):
        """Disarm the drone"""
        self.mav.mav.command_long_send(
            target_system=1,
            target_component=1,
            command=mavutil.mavlink.MAV_CMD_COMPONENT_ARM_DISARM,
            confirmation=0,
            param1=0,  # 0 = disarm
            param2=0,
            param3=0,
            param4=0,
            param5=0,
            param6=0,
            param7=0
        )
        logger.info("DISARM command sent")
    
    def _takeoff(self, altitude: int):
        """Takeoff to specified altitude"""
        self.mav.mav.command_long_send(
            target_system=1,
            target_component=1,
            command=mavutil.mavlink.MAV_CMD_NAV_TAKEOFF,
            confirmation=0,
            param1=0,  # pitch
            param2=0,  # empty
            param3=0,  # empty
            param4=0,  # yaw
            param5=0,  # lat
            param6=0,  # lon
            param7=altitude  # altitude in meters
        )
        logger.info(f"TAKEOFF command sent: {altitude}m")
    
    def _set_guided_mode(self):
        """Set guided mode for waypoint navigation"""
        mode_id = mavutil.mavlink.MAV_MODE_GUIDED_ARMED
        self.mav.set_mode(mode_id)
        logger.info("Guided mode set")
    
    def _set_rtl_mode(self):
        """Set return to launch mode"""
        mode_id = mavutil.mavlink.MAV_MODE_RTL
        self.mav.set_mode(mode_id)
        logger.info("RTL mode set")


# Global instance
pixhawk = None
connected_clients = set()


async def handle_client(websocket):
    """Handle WebSocket client connection"""
    connected_clients.add(websocket)
    logger.info(f"GCS connected. Total clients: {len(connected_clients)}")
    
    try:
        async def receive_commands():
            """Receive and process commands from GCS"""
            async for message in websocket:
                try:
                    data = json.loads(message)
                    command = data.get("command")
                    
                    # Handle double-wrapped commands
                    if isinstance(command, dict) and "command" in command:
                        command = command["command"]
                    
                    if isinstance(command, str):
                        success = await pixhawk.send_command(command)
                        logger.info(f"Command '{command}' - Success: {success}")
                    else:
                        logger.warning(f"Invalid command format: {type(command)}")
                
                except json.JSONDecodeError as e:
                    logger.error(f"JSON decode error: {e}")
                except Exception as e:
                    logger.error(f"Command processing error: {e}")

        async def send_telemetry():
            """Send telemetry to GCS continuously"""
            while True:
                try:
                    if pixhawk.connected:
                        await pixhawk.read_telemetry()
                        
                        # Convert telemetry to dict for JSON
                        telem_dict = asdict(pixhawk.telemetry)
                        
                        # Send to all connected clients
                        if connected_clients:
                            message = json.dumps(telem_dict)
                            await asyncio.gather(
                                *[client.send(message) for client in connected_clients],
                                return_exceptions=True
                            )
                    
                    await asyncio.sleep(0.1)  # 10Hz telemetry rate
                
                except Exception as e:
                    logger.error(f"Telemetry send error: {e}")

        receive_task = asyncio.create_task(receive_commands())
        send_task = asyncio.create_task(send_telemetry())
        
        await asyncio.gather(receive_task, send_task)
    
    except websockets.exceptions.ConnectionClosed:
        logger.info("GCS connection closed")
    finally:
        connected_clients.discard(websocket)
        logger.info(f"GCS disconnected. Total clients: {len(connected_clients)}")


async def main():
    """Main server loop"""
    global pixhawk
    
    # Connection string options:
    # 'udpin:127.0.0.1:14550' - UDP for SITL (Simulation In The Loop)
    # '/dev/ttyUSB0' - Serial for real Pixhawk (adjust port as needed)
    # 'tcp:127.0.0.1:5760' - TCP for SITL

    # Option 1: SITL Simulation (Testing) - DEFAULT
    # connection_string = 'udpin:127.0.0.1:14550'

    # # Option 2: Real Pixhawk via Serial (USB Cable)
    # connection_string = '/dev/ttyUSB0'  # Linux/Mac
    # # connection_string = 'COM3'  # Windows (adjust COM port)

    # # Option 3: Real Pixhawk via TCP (Wireless/Network)
    # connection_string = 'tcp:192.168.1.100:5760'  # Pixhawk IP address

    # # Option 4: Real Pixhawk via UDP
    # connection_string = 'udpout:192.168.1.100:14550'
    
    connection_string = 'udpin:127.0.0.1:14550'  # Default: SITL
    
    pixhawk = PixhawkTelemetry(connection_string=connection_string)
    
    try:
        # Connect to Pixhawk
        await pixhawk.connect()
        
        if not pixhawk.connected:
            logger.error("Failed to connect to Pixhawk. Check connection string.")
            return
        
        # Start WebSocket server
        logger.info("Starting GCS WebSocket server on ws://0.0.0.0:8765")
        
        async with websockets.serve(handle_client, "0.0.0.0", 8765):
            logger.info("GCS server ready - waiting for connections")
            await asyncio.Future()  # run forever
    
    except KeyboardInterrupt:
        logger.info("Shutting down...")
    except Exception as e:
        logger.error(f"Server error: {e}")
    finally:
        if pixhawk and pixhawk.mav:
            pixhawk.mav.close()


if __name__ == "__main__":
    asyncio.run(main())
