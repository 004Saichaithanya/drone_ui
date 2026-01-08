
"use client"

import { useTelemetryStore } from "@/stores/telemetryStore"

export function CompassIndicator() {
  const { heading } = useTelemetryStore()

  const getCardinalDirection = (h: number) => {
    const directions = ["N", "NNE", "NE", "ENE", "E", "ESE", "SE", "SSE", "S", "SSW", "SW", "WSW", "W", "WNW", "NW", "NNW"]
    const index = Math.round(h / 22.5) % 16
    return directions[index]
  }

  return (
    <div className="bg-gray-800 rounded-lg p-4 border border-gray-700">
      <h3 className="text-sm font-semibold mb-4 text-gray-300 uppercase tracking-wide">
        Compass / Heading
      </h3>

      {/* Compass SVG */}
      <div className="w-full max-w-xs mx-auto mb-4">
        <svg viewBox="0 0 200 200" className="w-full">
          {/* Outer ring */}
          <circle cx="100" cy="100" r="95" fill="#111827" stroke="#374151" strokeWidth="2" />
          <circle cx="100" cy="100" r="85" fill="none" stroke="#1f2937" strokeWidth="1" />

          {/* Degree markers (every 10 degrees) */}
          {Array.from({ length: 36 }).map((_, i) => {
            const angle = (i * 10 * Math.PI) / 180
            const x1 = 100 + 75 * Math.cos(angle - Math.PI / 2)
            const y1 = 100 + 75 * Math.sin(angle - Math.PI / 2)
            const x2 = 100 + 82 * Math.cos(angle - Math.PI / 2)
            const y2 = 100 + 82 * Math.sin(angle - Math.PI / 2)
            return (
              <line
                key={i}
                x1={x1}
                y1={y1}
                x2={x2}
                y2={y2}
                stroke="#6b7280"
                strokeWidth="1"
              />
            )
          })}

          {/* Cardinal directions */}
          <text x="100" y="22" textAnchor="middle" fontSize="16" fontWeight="bold" fill="#22c55e">
            N
          </text>
          <text x="178" y="105" textAnchor="middle" fontSize="14" fontWeight="bold" fill="#9ca3af">
            E
          </text>
          <text x="100" y="185" textAnchor="middle" fontSize="14" fontWeight="bold" fill="#9ca3af">
            S
          </text>
          <text x="22" y="105" textAnchor="middle" fontSize="14" fontWeight="bold" fill="#9ca3af">
            W
          </text>

          {/* Degree numbers */}
          {[0, 90, 180, 270].map((deg) => {
            const angle = (deg * Math.PI) / 180
            const x = 100 + 65 * Math.cos(angle - Math.PI / 2)
            const y = 100 + 65 * Math.sin(angle - Math.PI / 2)
            return (
              <text
                key={deg}
                x={x}
                y={y}
                textAnchor="middle"
                dominantBaseline="middle"
                fontSize="11"
                fill="#6b7280"
              >
                {deg}°
              </text>
            )
          })}

          {/* Heading needle (animated by heading value) */}
          <g transform={`rotate(${heading} 100 100)`}>
            {/* Main needle - magenta/pink */}
            <polygon points="100,25 94,50 100,45 106,50" fill="#ec4899" />
            {/* Tail needle - yellow */}
            <polygon points="100,100 94,130 100,125 106,130" fill="#eab308" opacity="0.6" />
          </g>

          {/* Center circle */}
          <circle cx="100" cy="100" r="8" fill="#06b6d4" stroke="#0891b2" strokeWidth="2" />
        </svg>
      </div>

      {/* Heading display */}
      <div className="space-y-3 text-sm border-t border-gray-700 pt-3">
        <div className="flex justify-between items-center bg-gray-900 p-2 rounded">
          <span className="text-gray-400">Heading:</span>
          <span className="text-2xl font-bold text-green-400">{heading.toFixed(1)}°</span>
        </div>
        <div className="flex justify-between items-center">
          <span className="text-gray-400">Direction:</span>
          <span className="text-lg font-bold text-cyan-400">{getCardinalDirection(heading)}</span>
        </div>
      </div>
    </div>
  )
}
