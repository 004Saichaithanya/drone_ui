
"use client"

import { useTelemetryStore } from "@/stores/telemetryStore"

export function AltitudeIndicator() {
  const { droneGps, speed } = useTelemetryStore()

  return (
    <div className="bg-gray-800 rounded-lg p-4 border border-gray-700">
      <h3 className="text-sm font-semibold mb-4 text-gray-300 uppercase tracking-wide">
        Altitude & Climb Rate
      </h3>

      {/* Main Altitude Display */}
      <div className="flex items-baseline gap-2 mb-6 bg-gray-900 p-3 rounded">
        <span className="text-5xl font-bold text-cyan-400">
          {droneGps.alt.toFixed(1)}
        </span>
        <span className="text-xl text-gray-400">m</span>
      </div>

      {/* Altitude Graph */}
      <div className="space-y-2 mb-4">
        <span className="text-xs text-gray-500">Altitude Profile</span>
        <div className="w-full h-24 bg-gray-900 rounded border border-gray-700 relative overflow-hidden">
          {/* Grid lines */}
          <div className="absolute inset-0 opacity-30">
            {[0, 1, 2, 3, 4].map((i) => (
              <div
                key={i}
                className="absolute w-full border-b border-gray-600"
                style={{ top: `${(i / 4) * 100}%` }}
              />
            ))}
          </div>

          {/* Altitude bar */}
          <div
            className="absolute bottom-0 left-2 w-12 bg-gradient-to-t from-cyan-500 to-blue-400 rounded-t transition-all duration-300 opacity-75"
            style={{ height: `${Math.min((droneGps.alt / 10) * 100, 100)}%` }}
          />

          {/* Height labels */}
          <div className="absolute right-2 top-1 text-xs text-gray-500">10m</div>
          <div className="absolute right-2 top-1/2 text-xs text-gray-500">5m</div>
          <div className="absolute right-2 bottom-1 text-xs text-gray-500">0m</div>
        </div>
      </div>

      {/* Stats */}
      <div className="space-y-2 text-sm border-t border-gray-700 pt-3">
        <div className="flex justify-between">
          <span className="text-gray-400">Current Alt:</span>
          <span className="text-cyan-400 font-mono font-bold">{droneGps.alt.toFixed(2)}m</span>
        </div>
        <div className="flex justify-between">
          <span className="text-gray-400">Vertical Speed:</span>
          <span className="text-green-400 font-mono font-bold">
            {speed > 0 ? "+" : ""}{(speed * 0.8).toFixed(1)} m/s
          </span>
        </div>
        <div className="flex justify-between">
          <span className="text-gray-400">Max Altitude:</span>
          <span className="text-blue-400 font-mono">4.0m</span>
        </div>
      </div>
    </div>
  )
}
