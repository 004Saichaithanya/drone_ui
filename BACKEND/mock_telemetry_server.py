import asyncio
import json
import websockets
import random
from dataclasses import dataclass

# =========================
# DRONE SIMULATION MODEL
# =========================

@dataclass
class DroneSimulation:
    lat: float = 37.7749
    lon: float = -122.4194
    alt: float = 0.0
    speed: float = 0.0
    heading: float = 0.0
    pitch: float = 0.0
    roll: float = 0.0

    armed: bool = False
    flying: bool = False

    battery_percent: float = 100.0

    returning_to_launch: bool = False
    target_alt: float = 0.0

    scout_mode: bool = False
    scouting_done: bool = False

    human_detected: bool = False
    detection_count: int = 0

    gyro_stable: bool = False
    gyro_check_count: int = 0

    # -------------------------
    # GYRO STABILITY CHECK
    # -------------------------
    def check_gyro_stability(self):
        if not self.armed:
            self.gyro_check_count = 0
            self.gyro_stable = False
            return

        if self.gyro_check_count < 5:
            self.gyro_check_count += 1

        if self.gyro_check_count >= 5:
            self.gyro_stable = True

    # -------------------------
    # STATE UPDATE
    # -------------------------
    def update(self):
        if self.armed and not self.flying:
            self.check_gyro_stability()

        # Battery drain
        if self.flying:
            self.battery_percent -= 0.08
        elif self.armed:
            self.battery_percent -= 0.01
        else:
            self.battery_percent += 0.01

        self.battery_percent = max(0, min(100, self.battery_percent))

        # Flight physics
        if self.flying:
            if self.alt < self.target_alt:
                self.alt += 0.3
                self.pitch = 5
                self.speed = 2.5
            elif self.alt > self.target_alt:
                self.alt -= 0.2
                self.pitch = -5
                self.speed = 1.5
            else:
                self.pitch = 0
                self.speed = 0.5

            self.lat += random.uniform(-0.00001, 0.00001)
            self.lon += random.uniform(-0.00001, 0.00001)

            # Human detection
            if self.scout_mode and random.random() < 0.15:
                self.human_detected = True
                self.detection_count += 1
            else:
                self.human_detected = False

            # RTL behavior
            if self.returning_to_launch:
                self.alt -= 0.3
                self.speed = 0.3

                if self.alt <= 0.1:
                    self.alt = 0.0
                    self.speed = 0.0
                    self.flying = False
                    self.armed = False
                    self.returning_to_launch = False
                    self.scout_mode = False

    # -------------------------
    # COMMAND HANDLER
    # -------------------------
    def handle_command(self, command: str) -> str:
        command = command.strip().upper()

        if command == "PING":
            return "PONG"

        if command == "ARM":
            self.armed = True
            self.gyro_check_count = 0
            self.gyro_stable = False
            return "ARMED"

        if command == "DISARM":
            self.armed = False
            self.flying = False
            self.gyro_check_count = 0
            self.gyro_stable = False
            return "DISARMED"

        if command.startswith("TAKEOFF:"):
            if self.armed and self.gyro_stable and not self.flying:
                try:
                    self.target_alt = int(command.split(":")[1])
                    self.flying = True
                    return f"TAKEOFF TO {self.target_alt}M"
                except:
                    return "INVALID TAKEOFF ALT"
            return "TAKEOFF DENIED"

        if command == "SCOUT":
            if self.flying:
                self.scout_mode = True
                self.scouting_done = False
                return "SCOUT STARTED"

        if command == "SCOUTING_DONE":
            self.scouting_done = True
            self.scout_mode = False
            return "SCOUT COMPLETE"

        if command in ["RTL", "ABORT"]:
            if self.flying:
                self.returning_to_launch = True
                self.scout_mode = False
                return "RTL INITIATED"

        return f"UNKNOWN COMMAND: {command}"

    # -------------------------
    # TELEMETRY (🚨 FIXED KEYS)
    # -------------------------
    def get_telemetry(self):
        return {
            "lat": round(self.lat, 6),
            "lon": round(self.lon, 6),
            "alt": round(self.alt, 2),
            "speed": round(self.speed, 2),
            "heading": round(self.heading, 1),
            "pitch": round(self.pitch, 1),
            "roll": round(self.roll, 1),

            "armed": self.armed,
            "flying": self.flying,

            "scoutMode": self.scout_mode,
            "scoutingDone": self.scouting_done,

            "gyroStable": self.gyro_stable,
            "gyroCheckCount": self.gyro_check_count,

            "batteryPercent": round(self.battery_percent, 1),
            "humanDetected": self.human_detected,
            "detectionCount": self.detection_count,
        }


# =========================
# WEBSOCKET SERVER
# =========================

drone = DroneSimulation()

async def handle_client(ws):
    print("[SERVER] Client connected")

    try:
        async for message in ws:
            try:
                data = json.loads(message)
                command = data.get("command") if isinstance(data, dict) else data

                if isinstance(command, dict):
                    command = command.get("command")

                if isinstance(command, str):
                    print(f"[CMD] {command}")
                    drone.handle_command(command)

            except Exception as e:
                print("[ERROR]", e)

            drone.update()
            await ws.send(json.dumps(drone.get_telemetry()))

    except websockets.exceptions.ConnectionClosed:
        print("[SERVER] Client disconnected")


async def main():
    async with websockets.serve(handle_client, "0.0.0.0", 8765):
        print("🚁 MOCK DRONE SERVER RUNNING")
        print("🌐 ws://localhost:8765")
        await asyncio.Future()

if __name__ == "__main__":
    asyncio.run(main())
