
"use client"

import { useEffect, useState } from "react"
import GroundControlStation from "./ground-control-station"
import { droneWebSocketClient } from "@/lib/telemetryWebSocket"
import { useTelemetryStore } from "@/stores/telemetryStore"

export default function GCSClientRoot() {
  const [connected, setConnected] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const sendCommand = useTelemetryStore((s) => s.sendCommand)

  useEffect(() => {
    // Get WebSocket URL from environment or use default
    const wsUrl = process.env.NEXT_PUBLIC_WS_URL || "ws://localhost:8765"
    
    // Connect to WebSocket
    const connect = async () => {
      try {
        setError(null)
        console.log("[GCS] Connecting to WebSocket:", wsUrl)
        await droneWebSocketClient.connect()
        setConnected(true)
        console.log("[GCS] Connected!")
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err)
        setError(`Connection failed: ${message}`)
        console.error("[GCS] Connection error:", err)
      }
    }

    connect()

    // Listen for command events from the store
    const handleSendCommand = (event: Event) => {
      const customEvent = event as CustomEvent
      const command = customEvent.detail.command
      droneWebSocketClient.sendCommand(command)
    }

    window.addEventListener("sendCommand", handleSendCommand)

    // Cleanup
    return () => {
      window.removeEventListener("sendCommand", handleSendCommand)
      droneWebSocketClient.disconnect()
    }
  }, [])

  if (error) {
    return (
      <div className="flex items-center justify-center h-screen bg-gray-900 text-white">
        <div className="text-center">
          <h1 className="text-3xl font-bold mb-4 text-red-500">CONNECTION ERROR</h1>
          <p className="text-xl mb-4">{error}</p>
          <p className="text-gray-400">Attempting to reconnect...</p>
        </div>
      </div>
    )
  }

  if (!connected) {
    return (
      <div className="flex items-center justify-center h-screen bg-gray-900 text-white">
        <div className="text-center">
          <h1 className="text-3xl font-bold mb-4">DRONE GROUND CONTROL STATION</h1>
          <div className="animate-pulse text-2xl mb-4">Connecting to backend...</div>
          <p className="text-gray-400">Waiting for WebSocket connection at ws://localhost:8765</p>
        </div>
      </div>
    )
  }

  return <GroundControlStation />
}
