# Backend Integration Guide

## Overview

The frontend connects to a Python WebSocket server that sends telemetry and log messages. This guide helps you integrate your existing backend.

## Expected Backend API

### Server Requirements

- **Port**: 8765 (configurable via frontend .env.local)
- **Protocol**: WebSocket (ws:// or wss://)
- **Framework**: Any Python framework that supports async WebSocket (websockets, FastAPI, etc.)

### Message Format (JSON)

#### 1. Telemetry Message

Sent continuously (ideally 5-10 Hz) with drone sensor data:

```json
{
  "action": "telemetry",
  "data": {
    "speed": 12.5,
    "heading": 45.2,
    "pitch": -5.1,
    "roll": 2.3,
    "droneGps": {
      "lat": 28.5450,
      "lon": 77.1920,
      "alt": 120.5
    },
    "droneArmed": true,
    "droneFlying": true
  }
}
```

**Fields** (all optional - send only what changed):
- `speed`: float (m/s) - ground speed
- `heading`: float (degrees 0-360) - compass heading
- `pitch`: float (degrees -90 to +90) - pitch angle
- `roll`: float (degrees -180 to +180) - roll angle
- `droneGps.lat`: float (-90 to +90) - latitude
- `droneGps.lon`: float (-180 to +180) - longitude
- `droneGps.alt`: float (meters) - altitude
- `droneArmed`: boolean - armed state
- `droneFlying`: boolean - flying state

#### 2. Log Message

Send when significant events occur or periodically:

```json
{
  "action": "log",
  "data": {
    "time": "14:35:22",
    "source": "DRONE",
    "level": "INFO",
    "message": "Drone armed and ready"
  }
}
```

**Fields**:
- `time`: string (HH:MM:SS) - timestamp
- `source`: string - "DRONE" or "GROUND"
- `level`: string - "INFO", "WARN", or "ERROR"
- `message`: string - log message

### Command Reception

The frontend sends commands as JSON:

```json
{
  "action": "command",
  "data": {
    "command": "ARM"
  }
}
```

Your backend should handle these command strings:

| Command | Meaning |
|---------|---------|
| `ARM` | Arm the drone |
| `DISARM` | Disarm the drone |
| `TAKEOFF:altitude` | Takeoff to altitude in meters (e.g., `TAKEOFF:15`) |
| `SCOUT` | Start area survey mission |
| `RTL` | Return to launch |
| `ABORT` | Emergency abort |

After executing a command, send a log message confirming the action.

## Example Backend Implementation

### Using Python `websockets` library

```python
import asyncio
import json
from websockets import serve, WebSocketServerProtocol
from typing import Set

# Global connected clients
clients: Set[WebSocketServerProtocol] = set()

async def handle_client(websocket: WebSocketServerProtocol, path: str):
    """Handle new WebSocket client connection"""
    clients.add(websocket)
    print(f"Client connected: {websocket.remote_address}")
    
    try:
        async for message in websocket:
            data = json.loads(message)
            command = data.get("data", {}).get("command")
            print(f"Received command: {command}")
            
            # Handle the command
            if command == "ARM":
                # Your code to arm drone
                response = {
                    "action": "log",
                    "data": {
                        "time": "14:35:22",
                        "source": "DRONE",
                        "level": "INFO",
                        "message": "Drone armed successfully"
                    }
                }
                await broadcast(response)
    finally:
        clients.remove(websocket)

async def broadcast(message: dict):
    """Send message to all connected clients"""
    if clients:
        await asyncio.gather(
            *[client.send(json.dumps(message)) for client in clients],
            return_exceptions=True
        )

async def telemetry_loop():
    """Continuously send telemetry"""
    while True:
        # Get current drone state (from your drone SDK)
        telemetry = {
            "action": "telemetry",
            "data": {
                "speed": get_speed(),
                "heading": get_heading(),
                "pitch": get_pitch(),
                "roll": get_roll(),
                "droneGps": {
                    "lat": get_latitude(),
                    "lon": get_longitude(),
                    "alt": get_altitude()
                },
                "droneArmed": is_armed(),
                "droneFlying": is_flying()
            }
        }
        
        await broadcast(telemetry)
        await asyncio.sleep(0.2)  # 5 Hz

async def main():
    async with serve(handle_client, "0.0.0.0", 8765):
        print("WebSocket server running on ws://0.0.0.0:8765")
        
        # Start telemetry loop
        asyncio.create_task(telemetry_loop())
        
        await asyncio.Future()  # Run forever

if __name__ == "__main__":
    asyncio.run(main())
```

### Using FastAPI + WebSockets

```python
from fastapi import FastAPI, WebSocket
from fastapi.middleware.cors import CORSMiddleware
import asyncio
import json
from datetime import datetime

app = FastAPI()
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

clients: set = set()

@app.websocket("/ws")
async def websocket_endpoint(websocket: WebSocket):
    await websocket.accept()
    clients.add(websocket)
    
    try:
        while True:
            data = await websocket.receive_text()
            message = json.loads(data)
            command = message.get("data", {}).get("command")
            
            # Handle command
            if command == "ARM":
                # Your code
                pass
            
            # Receive commands but could also send telemetry here
    except Exception as e:
        print(f"Error: {e}")
    finally:
        clients.remove(websocket)

async def broadcast_telemetry():
    """Broadcast telemetry every 200ms"""
    while True:
        message = {
            "action": "telemetry",
            "data": {
                "speed": 10.5,
                "heading": 90.0,
                "pitch": 0.0,
                "roll": 0.0,
                "droneGps": {
                    "lat": 28.5450,
                    "lon": 77.1920,
                    "alt": 100.0
                },
                "droneArmed": True,
                "droneFlying": True
            }
        }
        
        for client in clients.copy():
            try:
                await client.send_json(message)
            except:
                pass
        
        await asyncio.sleep(0.2)

@app.on_event("startup")
async def startup():
    asyncio.create_task(broadcast_telemetry())

# Run: uvicorn script:app --host 0.0.0.0 --port 8765
```

## Integration Checklist

- [ ] Backend listens on port 8765 (or configure .env.local)
- [ ] Telemetry sent as JSON with "action": "telemetry"
- [ ] Log messages sent with "action": "log"
- [ ] Commands received and processed
- [ ] Telemetry sent at 5-10 Hz for smooth UI
- [ ] All numeric fields are numbers (not strings)
- [ ] GPS coordinates are in valid ranges
- [ ] Message timestamps are in HH:MM:SS format
- [ ] Backend handles client reconnection gracefully

## Testing Integration

1. **Verify connection**:
   ```bash
   wscat -c ws://localhost:8765
   # or
   websocat ws://localhost:8765
   ```

2. **Send test telemetry**:
   ```json
   {"action":"telemetry","data":{"speed":5.0,"heading":90,"droneGps":{"lat":28.545,"lon":77.192,"alt":50}}}
   ```

3. **Check GCS updates**: Values should appear in real-time

4. **Send command from GCS**: Should appear in backend logs

## Performance Tips

- Send telemetry at 5-10 Hz (200-100ms intervals)
- Only send changed fields in telemetry messages
- Batch log messages if sending many per second
- Use compact JSON (no extra whitespace)
- Implement connection pooling for multiple clients
- Monitor memory usage (GCS keeps 200 log entries)

## Troubleshooting

**Frontend shows "Connection refused"**
- Check backend is running: `netstat -an | grep 8765`
- Verify firewall allows port 8765
- Check WebSocket URL in .env.local

**GCS shows connecting but times out**
- Verify backend accepts connections
- Check if port is correct
- Ensure backend is listening on 0.0.0.0 (not just 127.0.0.1)

**Telemetry not updating**
- Check message format matches JSON spec
- Verify "action": "telemetry" is present
- Ensure fields are correct type (numbers not strings)
- Check GPS is within valid range (-90 to +90 lat, -180 to +180 lon)

**Commands not working**
- Check backend is receiving command messages
- Verify backend implementation of command handlers
- Log what commands are received in backend

---

Happy integrating! Questions? Check the mock_telemetry_server.py for reference implementation.
