import asyncio
import json
import websockets
import random
from dataclasses import dataclass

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
    
    def check_gyro_stability(self):
        """Increment gyro stability check (5 checks needed)"""
        if not self.armed:
            self.gyro_check_count = 0
            self.gyro_stable = False
            return False
        
        # Increment check count every update
        if self.gyro_check_count < 5:
            self.gyro_check_count += 1
        
        if self.gyro_check_count >= 5:
            self.gyro_stable = True
            return True
        
        return False

    def update(self):
        """Update drone state"""
        
        # Check gyro stability if armed but not flying
        if self.armed and not self.flying:
            self.check_gyro_stability()
        
        # Battery drain
        if self.flying:
            self.battery_percent -= 0.08
        elif self.armed:
            self.battery_percent -= 0.005
        else:
            self.battery_percent += 0.01

        self.battery_percent = max(0, min(100, self.battery_percent))

        # Altitude control
        if self.flying:
            if self.alt < self.target_alt:
                self.pitch = 5
                self.alt += 0.3
                self.speed = 2.5
            elif self.alt > self.target_alt:
                self.pitch = -5
                self.alt -= 0.2
                self.speed = 1.5
            else:
                self.pitch = 0
                self.speed = 0.5

            # Random GPS movement during flight
            self.lat += random.uniform(-0.00001, 0.00001)
            self.lon += random.uniform(-0.00001, 0.00001)

            # Human detection during scout
            if self.scout_mode and random.random() < 0.15:
                self.human_detected = True
                self.detection_count += 1

            # RTL descent
            if self.returning_to_launch:
                self.pitch = -5
                self.alt -= 0.3
                self.speed = 0.3

                if self.alt <= 0.1:
                    self.alt = 0.0
                    self.speed = 0.0
                    self.flying = False
                    self.armed = False
                    self.returning_to_launch = False
                    self.scout_mode = False

    def handle_command(self, command: str) -> str:
        """Process drone commands"""
        # Ensure command is a string
        if not isinstance(command, str):
            return f"ERROR: Command must be string, got {type(command).__name__}"
        
        command = command.strip().upper()
        
        if command == "PING":
            return "PONG"
        
        elif command == "ARM":
            if not self.flying:
                self.armed = True
                self.gyro_check_count = 0
                self.gyro_stable = False
                return "ARMED"
        
        elif command == "DISARM":
            self.armed = False
            self.gyro_stable = False
            self.gyro_check_count = 0
            return "DISARMED"
        
        elif command.startswith("TAKEOFF:"):
            if self.armed and self.gyro_stable and not self.flying:
                try:
                    alt = int(command.split(":")[1])
                    self.flying = True
                    self.target_alt = alt
                    return f"TAKING OFF TO {alt}M"
                except (ValueError, IndexError):
                    return "ERROR: Invalid takeoff altitude"
            elif self.armed and not self.gyro_stable:
                return "ERROR: Gyro not stable"
            else:
                return "ERROR: Cannot takeoff"
        
        elif command == "SCOUT":
            if self.flying and not self.scout_mode:
                self.scout_mode = True
                self.scouting_done = False
                return "SCOUT MODE ACTIVATED"
        
        elif command == "SCOUTING_DONE":
            self.scouting_done = True
            self.scout_mode = False
            return "SCOUTING COMPLETED"
        
        elif command == "RTL":
            if self.flying:
                self.scout_mode = False
                self.returning_to_launch = True
                return "RETURNING TO LAUNCH"
        
        elif command == "ABORT":
            self.scout_mode = False
            self.returning_to_launch = True
            return "ABORT - RTL INITIATED"
        
        return f"UNKNOWN COMMAND: {command}"

    def get_telemetry(self) -> dict:
        """Get current drone telemetry"""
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
            "scout_mode": self.scout_mode,
            "scouting_done": self.scouting_done,
            "gyro_stable": self.gyro_stable,
            "gyro_check_count": self.gyro_check_count,
            "batteryPercent": round(self.battery_percent, 1),
            "humanDetected": self.human_detected,
            "detectionCount": self.detection_count,
        }


drone = DroneSimulation()
clients = set()

async def handle_client(websocket):
    clients.add(websocket)
    print("[SERVER] Client connected")
    
    try:
        async for message in websocket:
            try:
                # Parse incoming message
                data = json.loads(message)
                print(f"[DEBUG] Received: {data}")
                
                # Extract command - handle nested format
                command = data.get("command") if isinstance(data, dict) else data
                
                # If command is still a dict, unwrap it (handle double wrapping)
                if isinstance(command, dict) and "command" in command:
                    command = command.get("command")
                
                if command and isinstance(command, str):
                    response = drone.handle_command(command)
                    print(f"[COMMAND] {command} -> {response}")
                elif command:
                    print(f"[ERROR] Command is not a string: {type(command).__name__}: {command}")
                else:
                    print("[ERROR] No command provided")
                    
            except json.JSONDecodeError as e:
                print(f"[ERROR] Invalid JSON: {message} - {e}")
            except Exception as e:
                print(f"[ERROR] Exception: {e}")
            
            # Update drone state
            drone.update()
            
            # Send telemetry
            telemetry = drone.get_telemetry()
            
            try:
                await websocket.send(json.dumps(telemetry))
            except websockets.exceptions.ConnectionClosed:
                break
    
    except websockets.exceptions.ConnectionClosed:
        print("[SERVER] Client disconnected")
    finally:
        clients.discard(websocket)


async def main():
    async with websockets.serve(handle_client, "0.0.0.0", 8765):
        print("[SERVER] Drone telemetry server running on ws://0.0.0.0:8765")
        await asyncio.Future()  # run forever

if __name__ == "__main__":
    asyncio.run(main())
