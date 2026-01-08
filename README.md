# Drone Ground Control Station - Real-Time Dashboard

A mission-grade, real-time drone ground control web dashboard built with React/Next.js and WebSocket for live telemetry streaming.

## Features

### Real-Time Telemetry Display
- **Live Position**: GPS coordinates (latitude/longitude) with high precision
- **Altitude**: Real-time altitude reading in meters
- **Speed**: Current velocity in m/s
- **Attitude**: Pitch, Roll, Heading angles
- **Battery**: Battery percentage indicator
- **Armed/Flying Status**: Real-time drone state display

### Flight Instruments
- **Artificial Horizon**: Visual pitch and roll indicator
- **Compass Indicator**: Real-time heading display with cardinal directions
- **Attitude Box**: Numerical display of pitch, roll, and heading

### Live Map
- **Leaflet-based interactive map** with OpenStreetMap tiles
- **Drone Marker**: Custom SVG drone icon that updates in real-time
- **Smooth Animation**: Marker movement smoothly interpolated (no jumping)
- **Auto-follow**: Map automatically centers on drone position
- **Popup Info**: Click marker for GPS and altitude details

### System Log Panel
- **Real-time log streaming** from backend
- **Color-coded by severity**: ERROR (red), WARN (yellow), INFO (green/blue)
- **Source filtering**: Show logs from DRONE, GROUND, or combined
- **Timestamp display**: Precise time information for each log
- **Auto-scroll**: Panel automatically scrolls to latest messages
- **Persistent history**: Last 200 messages kept in memory

### Command Interface
- **Command input box** for sending commands to backend
- **Supported commands**: 
  - `ARM` / `DISARM` - Arm/disarm the drone
  - `TAKEOFF:altitude` - Takeoff to specified altitude (e.g., `TAKEOFF:15`)
  - `SCOUT` - Start area survey mission
  - `RTL` - Return to launch
  - `ABORT` - Emergency abort
- **Sent commands appear in logs** with GROUND source
- **Real-time feedback** on command execution

### High-Contrast UI
- **Dark theme** optimized for outdoor readability
- **Mission-grade layout** with clear instrument hierarchy
- **Color-coded alerts**: Red for armed, green for flying
- **Professional typography**: Monospace fonts for telemetry data
- **Responsive design**: Adapts to different screen sizes

## Architecture

### Technology Stack
- **Frontend**: Next.js 15+ with React 19
- **State Management**: Zustand for lightweight reactive state
- **Real-time Communication**: WebSocket (native browser API)
- **Styling**: Tailwind CSS with dark theme
- **Mapping**: Leaflet + OpenStreetMap
- **Type Safety**: TypeScript

### Data Flow
```
Backend (Python WebSocket Server)
    ↓
droneWebSocketClient (WebSocket handler)
    ↓
useTelemetryStore (Zustand state store)
    ↓
React Components (UI rendering)
```

## Installation

### Prerequisites
- Node.js 18+
- npm or pnpm

### Setup

1. **Install dependencies**:
   ```bash
   cd FRONTEND
   npm install
   # or
   pnpm install
   ```

2. **Environment Configuration**:
   Create `.env.local` in FRONTEND directory:
   ```env
   NEXT_PUBLIC_WS_URL=ws://localhost:8765
   ```
   
   Adjust the URL to match your backend server:
   - Local: `ws://localhost:8765`
   - Remote: `ws://192.168.1.100:8765`
   - Production: `wss://your-domain.com:8765` (for HTTPS)

3. **Start development server**:
   ```bash
   npm run dev
   # or
   pnpm dev
   ```
   
   Open [http://localhost:3000](http://localhost:3000) in your browser.

## Backend Integration

### WebSocket Message Format

The backend should send JSON messages in one of two formats:

#### 1. Log Messages
```json
{
  "action": "log",
  "data": {
    "time": "14:35:22",
    "source": "DRONE",
    "level": "INFO",
    "message": "Drone armed and ready to fly"
  }
}
```

**Fields**:
- `time`: HH:MM:SS format (timestamp)
- `source`: "DRONE" or "GROUND" 
- `level`: "INFO", "WARN", or "ERROR"
- `message`: Log message text

#### 2. Telemetry Messages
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

**Fields** (all optional for incremental updates):
- `speed`: Velocity in m/s (number)
- `heading`: Compass heading in degrees (0-360)
- `pitch`: Pitch angle in degrees (-90 to +90)
- `roll`: Roll angle in degrees (-180 to +180)
- `droneGps.lat`: Latitude (WGS84, -90 to +90)
- `droneGps.lon`: Longitude (WGS84, -180 to +180)
- `droneGps.alt`: Altitude above sea level in meters
- `droneArmed`: Boolean indicating armed state
- `droneFlying`: Boolean indicating flying state

**Important**: Telemetry updates are incremental. Only send fields that have changed. The frontend merges new values into the existing state.

### Backend Command Reception

The frontend sends commands via WebSocket:
```json
{
  "action": "command",
  "data": {
    "command": "ARM"
  }
}
```

Your backend should handle:
- `ARM` - Arm the drone
- `DISARM` - Disarm the drone
- `TAKEOFF:altitude` - Takeoff to specified altitude (e.g., `TAKEOFF:15`)
- `SCOUT` - Start survey mission
- `RTL` - Return to launch
- `ABORT` - Emergency stop

## Usage

### Starting the Dashboard

1. **Start your backend WebSocket server** (running on port 8765)
2. **Start the frontend** with `npm run dev`
3. **Navigate to** http://localhost:3000

### Connection Status

- **Connecting screen**: Shows "Connecting to backend..." while attempting connection
- **Connection error**: Displays error message and attempts auto-reconnect
- **Connected**: Full GCS interface visible and receiving data

### Flying Operations

1. **Arm the drone**: Type `ARM` in command box and press SEND
2. **Takeoff**: Type `TAKEOFF:10` (for 10 meters) and press SEND
3. **Monitor flight**: Watch telemetry, altitude, speed, attitude in real-time
4. **Return to home**: Type `RTL` in command box
5. **Land**: Drone will descend and disarm automatically after RTL

### Log Monitoring

- Logs appear in real-time in the right panel
- Color-coded by severity and source
- Auto-scrolls to latest messages
- Last 200 messages retained

## Testing with Mock Backend

For testing without a real drone, you can run the mock telemetry simulator:

```bash
cd BACKEND
python3 mock_telemetry_server.py
```

This will start a WebSocket server on port 8765 that sends simulated telemetry data.

## Performance Optimizations

- **Efficient re-renders**: Zustand selectors prevent unnecessary updates
- **Smooth animations**: 60fps marker animation on map
- **Auto-reconnect**: WebSocket automatically reconnects on disconnection
- **Memory management**: Only keeps last 200 log entries in memory
- **Responsive layout**: Flexbox grid adapts to screen size

## Troubleshooting

### Connection refused / Cannot reach backend
- Verify backend is running and listening on port 8765
- Check firewall settings
- Verify WebSocket URL in `.env.local`
- Use `wss://` for HTTPS/secure connections

### Telemetry not updating
- Check browser console for WebSocket errors
- Verify backend is sending valid JSON
- Ensure message action is "telemetry" or "log"
- Check that GPS coordinates are within valid ranges

### Map not loading
- Verify OpenStreetMap is accessible
- Check browser console for CORS errors
- Map should show centered at drone's GPS position

### UI cutting off or unresponsive
- Check browser window size (minimum 1024x768 recommended)
- Try refreshing the page
- Clear browser cache and reload

## Building for Production

```bash
cd FRONTEND
npm run build
npm start
```

For deployment:
- Set `NEXT_PUBLIC_WS_URL` to your production WebSocket URL
- Use `wss://` for secure WebSocket connections (HTTPS)
- Configure CORS headers on backend if needed

## System Requirements

- **Frontend Server**: Node.js 18+, 512MB RAM
- **Backend Server**: Python 3.8+, WebSocket capable
- **Browser**: Modern browser with WebSocket support (Chrome, Firefox, Edge, Safari)
- **Network**: Low-latency connection (WiFi or cellular)
- **Screen**: 1024x768 minimum (1920x1080+ recommended for full detail)

## License

[Your license here]

## Support

For issues or questions, please check the logs in the GCS interface for detailed error messages.
