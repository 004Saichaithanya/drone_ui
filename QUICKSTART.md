# Quick Start Guide - Drone GCS

## 🚀 Get Running in 5 Minutes

### Option 1: Test with Mock Server (No Real Drone Needed)

**Terminal 1 - Start Mock Backend:**
```bash
cd BACKEND
pip install websockets  # if not already installed
python3 mock_telemetry_server.py
```
Expected output:
```
[...] INFO: Starting Mock Drone WebSocket Server...
[...] INFO: Listening on ws://localhost:8765
[...] INFO: Server running. Press Ctrl+C to stop.
```

**Terminal 2 - Start Frontend:**
```bash
cd FRONTEND
npm install  # first time only
npm run dev
```
Expected output:
```
> next dev
  ▲ Next.js 15.x.x
  - Local:        http://localhost:3000
```

**Browser:**
- Open [http://localhost:3000](http://localhost:3000)
- You should see "Connecting to backend..."
- After connection, full GCS interface appears

### Option 2: Connect to Real Backend

1. **Start your backend** WebSocket server on port 8765
2. **Configure frontend** - Create `.env.local` in FRONTEND directory:
   ```
   NEXT_PUBLIC_WS_URL=ws://192.168.1.100:8765
   ```
   Replace IP/hostname with your backend server

3. **Start frontend:**
   ```bash
   cd FRONTEND
   npm run dev
   ```

4. **Open browser** to http://localhost:3000

## 🎮 Using the GCS

### Send a Command

1. Look for the command input box (bottom right)
2. Type a command (e.g., `ARM`)
3. Press SEND button
4. Command appears in log panel with "GROUND" source

### Supported Commands

| Command | Function |
|---------|----------|
| `ARM` | Arm the drone |
| `DISARM` | Disarm the drone |
| `TAKEOFF:15` | Takeoff to 15 meters |
| `SCOUT` | Start area survey |
| `RTL` | Return to launch |
| `ABORT` | Emergency stop |

### Monitor Telemetry

- **Altitude**: Top telemetry box shows current altitude
- **Speed**: Current velocity in m/s
- **Battery**: Percentage indicator
- **GPS**: Precise latitude/longitude
- **Attitude**: Pitch, roll, heading angles
- **Map**: Click drone marker for position popup

### Read Logs

- **Right panel** shows real-time system log
- **Color coding**:
  - 🟢 Green = INFO (normal)
  - 🟡 Yellow = WARN (warning)
  - 🔴 Red = ERROR (critical)
- **Auto-scroll** to latest messages
- **Source shows** if message from DRONE or GROUND

## 🛠️ Troubleshooting

### "Connection refused" Error

**Problem**: Cannot connect to backend
**Solution**:
1. Verify backend is running: `netstat -an | grep 8765` (Unix) or `netstat -an | findstr 8765` (Windows)
2. Check firewall allows port 8765
3. Verify WebSocket URL in `.env.local` is correct
4. Check if backend is on different machine - use actual IP/hostname

### Telemetry Not Updating

**Problem**: Altitude/speed/position frozen
**Solution**:
1. Check browser console (F12) for WebSocket errors
2. Verify backend is continuously sending telemetry
3. Check message format matches specification in README.md
4. Try refreshing page (Ctrl+R)

### Map Shows Blank/Grey

**Problem**: Map tiles not loading
**Solution**:
1. Check internet connection (map uses OpenStreetMap tiles)
2. Verify you're not in offline mode
3. Check browser console for CORS errors
4. Map defaults to 0,0 if no GPS data - send valid coordinates

### Commands Not Working

**Problem**: Command sent but no effect
**Solution**:
1. Verify backend is receiving commands (check backend logs)
2. Ensure command format is correct (e.g., `TAKEOFF:15` with colon)
3. Check drone prerequisites (e.g., must ARM before TAKEOFF)
4. Look for error messages in log panel

## 📊 What's Running

### Frontend (Next.js - Port 3000)
- Real-time React UI
- WebSocket client
- State management (Zustand)
- Leaflet map
- Flight instruments

### Backend (Python - Port 8765)
- WebSocket server
- Telemetry streaming
- Command reception
- Logging

### Data Flow
```
Backend (Telemetry & Logs)
        ↓
WebSocket (ws://localhost:8765)
        ↓
Frontend (React Components)
        ↓
Your Screen
```

## 🎯 Next Steps

- **Production**: See README.md for building and deployment
- **Customization**: Modify colors/layout in GCS components
- **Backend Integration**: Connect your actual drone software
- **Testing**: Use mock server for development

## 📞 Common Questions

**Q: Can I access from another computer?**
A: Yes! Change FRONTEND/.env.local to use your backend's IP:
```
NEXT_PUBLIC_WS_URL=ws://192.168.x.x:8765
```

**Q: How to secure the connection?**
A: Use secure WebSocket (wss://) with SSL certificate on backend

**Q: Can I customize the UI?**
A: Yes! All components are in FRONTEND/components/gcs/

**Q: What if my browser doesn't support WebSocket?**
A: It won't work - use a modern browser (Chrome, Firefox, Edge, Safari)

---

**Ready to fly? Happy testing!** 🚁
