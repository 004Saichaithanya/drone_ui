import { useEffect, useRef } from "react"
import { useTelemetryStore } from "@/stores/telemetryStore"

export function useWebSocketClient() {
  const websocketRef = useRef<WebSocket | null>(null)
  const reconnectTimeoutRef = useRef<NodeJS.Timeout | null>(null)
  const prevStateRef = useRef<any>({})
  const { setState, addLog } = useTelemetryStore()

  useEffect(() => {
    const connectWebSocket = () => {
      try {
        websocketRef.current = new WebSocket("ws://localhost:8765")

        websocketRef.current.onopen = () => {
          addLog("Connected to drone backend")
          prevStateRef.current = {}
        }

        websocketRef.current.onmessage = (event) => {
          const telemetry = JSON.parse(event.data)

          // Update Zustand store
          setState({
            droneGps: {
              lat: telemetry.lat,
              lon: telemetry.lon,
              alt: telemetry.alt,
            },
            speed: telemetry.speed,
            heading: telemetry.heading,
            pitch: telemetry.pitch,
            roll: telemetry.roll,
            droneArmed: telemetry.armed,
            droneFlying: telemetry.flying,
            batteryPercent: telemetry.batteryPercent,
            humanDetected: telemetry.humanDetected,
            detectionCount: telemetry.detectionCount,
          })

          // Log only state CHANGES
          if (telemetry.armed !== prevStateRef.current.armed) {
            addLog(telemetry.armed ? "Drone ARMED" : "Drone DISARMED")
            prevStateRef.current.armed = telemetry.armed
          }

          if (telemetry.flying !== prevStateRef.current.flying) {
            addLog(telemetry.flying ? "Drone TOOK OFF" : "Drone LANDED")
            prevStateRef.current.flying = telemetry.flying
          }

          // Dispatch custom event with full telemetry
          window.dispatchEvent(
            new CustomEvent("telemetryUpdate", { detail: telemetry })
          )
        }

        websocketRef.current.onerror = (error) => {
          addLog("WebSocket error occurred")
          console.error("[WS ERROR]", error)
        }

        websocketRef.current.onclose = () => {
          addLog("Disconnected from backend - reconnecting in 3s...")
          
          // Reconnect after 3 seconds
          reconnectTimeoutRef.current = setTimeout(connectWebSocket, 3000)
        }
      } catch (error) {
        console.error("[WS CONNECTION ERROR]", error)
        addLog("Failed to connect to backend")
        
        reconnectTimeoutRef.current = setTimeout(connectWebSocket, 3000)
      }
    }

    connectWebSocket()

    return () => {
      if (websocketRef.current) {
        websocketRef.current.close()
      }
      if (reconnectTimeoutRef.current) {
        clearTimeout(reconnectTimeoutRef.current)
      }
    }
  }, [setState, addLog])

  // Listen for custom events to send commands
  useEffect(() => {
    const handleCommand = (event: Event) => {
      const customEvent = event as CustomEvent
      const commandStr = customEvent.detail

      if (websocketRef.current && websocketRef.current.readyState === WebSocket.OPEN) {
        // Ensure we're sending proper JSON format: {"command": "PING"}
        const payload = JSON.stringify({ command: commandStr })
        console.log("[WS SEND]", payload)
        websocketRef.current.send(payload)
      } else {
        console.log("[WS] Connection not ready, state:", websocketRef.current?.readyState)
      }
    }

    window.addEventListener("sendCommand", handleCommand)
    return () => window.removeEventListener("sendCommand", handleCommand)
  }, [])
}
