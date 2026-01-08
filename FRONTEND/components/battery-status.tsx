"use client"

import { useTelemetryStore } from "@/stores/telemetryStore"

export function BatteryStatus() {
  const { batteryPercent: rawBatteryPercent, logs } = useTelemetryStore()

  // Default to 0 if undefined or null
  const batteryPercent = rawBatteryPercent ?? 0

  const getBatteryColor = () => {
    if (batteryPercent > 50) return "text-green-400"
    if (batteryPercent > 25) return "text-yellow-400"
    return "text-red-500"
  }

  const getBatteryBarColor = () => {
    if (batteryPercent > 50) return "bg-green-500"
    if (batteryPercent > 25) return "bg-yellow-500"
    return "bg-red-500"
  }

  return (
    <div className="bg-gray-800 rounded-lg p-4 border border-gray-700">
      <h3 className="text-sm font-semibold mb-4 text-gray-300 uppercase tracking-wide">
        Battery Status
      </h3>

      {/* Battery Percentage */}
      <div className="space-y-2 mb-4">
        <div className="flex justify-between items-center">
          <span className="text-xs text-gray-400">Charge Level</span>
          <span className={`text-2xl font-bold ${getBatteryColor()}`}>
            {batteryPercent.toFixed(1)}%
          </span>
        </div>

        {/* Battery bar */}
        <div className="w-full bg-gray-700 rounded-full h-4 overflow-hidden">
          <div
            className={`h-full transition-all duration-300 ${getBatteryBarColor()}`}
            style={{ width: `${batteryPercent}%` }}
          />
        </div>
      </div>

      {/* Battery Health */}
      <div className="flex gap-2 mb-4">
        <div
          className={`flex-1 px-3 py-2 rounded text-center text-xs font-bold ${
            batteryPercent > 50
              ? "bg-green-900 text-green-300"
              : batteryPercent > 25
              ? "bg-yellow-900 text-yellow-300"
              : "bg-red-900 text-red-300"
          }`}
        >
          {batteryPercent > 50 ? "✓ Good" : batteryPercent > 25 ? "⚠ Low" : "✕ Critical"}
        </div>
      </div>

      {/* Battery Stats */}
      <div className="space-y-2 text-sm border-t border-gray-700 pt-3">
        <div className="flex justify-between">
          <span className="text-gray-400">Voltage:</span>
          <span className="text-cyan-400 font-mono">12.6V</span>
        </div>
        <div className="flex justify-between">
          <span className="text-gray-400">Current:</span>
          <span className="text-cyan-400 font-mono">0.0A</span>
        </div>
        <div className="flex justify-between">
          <span className="text-gray-400">Est. Time:</span>
          <span className="text-purple-400 font-mono font-bold">--:--</span>
        </div>
      </div>
    </div>
  )
}
