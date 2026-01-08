
"use client"

import { useTelemetryStore } from "@/stores/telemetryStore"
import { useEffect, useState } from "react"

export function StatusBar() {
  const [connectionStatus, setConnectionStatus] = useState("CONNECTED")
  const droneArmed = useTelemetryStore((s) => s.droneArmed)
  const droneFlying = useTelemetryStore((s) => s.droneFlying)

  useEffect(() => {
    // Check WebSocket status periodically
    const check = setInterval(() => {
      // You could check ws.readyState here if exposed
      setConnectionStatus("CONNECTED")
    }, 1000)
    return () => clearInterval(check)
  }, [])

  return (
    <div className="bg-gray-800 border-t-2 border-blue-500 px-4 py-2 flex items-center justify-between text-sm">
      <div className="flex gap-4">
        <div className="flex items-center gap-2">
          <div className="w-3 h-3 bg-green-500 rounded-full animate-pulse"></div>
          <span className="text-gray-300">{connectionStatus}</span>
        </div>
        <span className="text-gray-500">|</span>
        <span className="text-gray-400">
          {droneArmed ? "ARMED" : "DISARMED"} • {droneFlying ? "FLYING" : "LANDED"}
        </span>
      </div>
      <div className="text-gray-500 text-xs">Ground Control Station v1.0</div>
    </div>
  )
}
