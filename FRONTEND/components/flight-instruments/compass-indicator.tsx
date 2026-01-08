"use client"

import { useMemo } from "react"

interface CompassIndicatorProps {
  heading?: number
}

export default function CompassIndicator({ heading = 0 }: CompassIndicatorProps) {
  // Pre-calculate all compass lines once to avoid hydration issues
  const compassLines = useMemo(() => {
    const lines = []
    const radius = 60
    const centerX = 150
    const centerY = 75

    for (let deg = 0; deg < 360; deg += 5) {
      const rad = (deg * Math.PI) / 180
      // Round to avoid floating point precision issues
      const x1 = Math.round((centerX + radius * Math.sin(rad)) * 100) / 100
      const y1 = Math.round((centerY - radius * Math.cos(rad)) * 100) / 100
      const x2 = Math.round((centerX + (radius + 8) * Math.sin(rad)) * 100) / 100
      const y2 = Math.round((centerY - (radius + 8) * Math.cos(rad)) * 100) / 100

      lines.push({ deg, x1, y1, x2, y2 })
    }
    return lines
  }, [])

  const headingRad = (heading * Math.PI) / 180
  const needleLength = 50

  return (
    <div className="w-full h-full flex items-center justify-center bg-gray-900 rounded">
      <svg viewBox="0 0 300 150" className="w-full h-full" style={{ maxHeight: "200px" }}>
        <defs>
          <filter id="glow">
            <feGaussianBlur stdDeviation="2" result="coloredBlur" />
            <feMerge>
              <feMergeNode in="coloredBlur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        {/* Background circle */}
        <rect x="50" y="10" width="200" height="130" fill="#1a1a2e" rx="8" />

        {/* Compass circle */}
        <circle cx="150" cy="75" r="65" fill="#0f3460" stroke="#00ff88" strokeWidth="2" />

        {/* Degree markers */}
        {compassLines.map((line) => (
          <g key={line.deg}>
            <line
              x1={line.x1}
              y1={line.y1}
              x2={line.x2}
              y2={line.y2}
              stroke="#00FF00"
              strokeWidth="1"
            />
            {/* Cardinal direction labels */}
            {line.deg === 0 && (
              <text
                x="150"
                y="25"
                textAnchor="middle"
                fill="#FF0000"
                fontSize="12"
                fontWeight="bold"
                filter="url(#glow)"
              >
                N
              </text>
            )}
            {line.deg === 90 && (
              <text
                x="220"
                y="80"
                textAnchor="middle"
                fill="#00FF00"
                fontSize="12"
                fontWeight="bold"
              >
                E
              </text>
            )}
            {line.deg === 180 && (
              <text
                x="150"
                y="135"
                textAnchor="middle"
                fill="#0099FF"
                fontSize="12"
                fontWeight="bold"
              >
                S
              </text>
            )}
            {line.deg === 270 && (
              <text
                x="80"
                y="80"
                textAnchor="middle"
                fill="#FFFF00"
                fontSize="12"
                fontWeight="bold"
              >
                W
              </text>
            )}
          </g>
        ))}

        {/* Degree numbers every 30 degrees */}
        {[0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330].map((deg) => {
          const rad = (deg * Math.PI) / 180
          const x = 150 + 50 * Math.sin(rad)
          const y = 75 - 50 * Math.cos(rad)
          return (
            <text
              key={`num-${deg}`}
              x={x}
              y={y}
              textAnchor="middle"
              dominantBaseline="middle"
              fill="#AAAAAA"
              fontSize="9"
            >
              {deg}
            </text>
          )
        })}

        {/* Heading needle (animated) */}
        <g transform={`rotate(${heading} 150 75)`}>
          <line
            x1="150"
            y1="75"
            x2="150"
            y2={75 - needleLength}
            stroke="#FF3333"
            strokeWidth="3"
            strokeLinecap="round"
            filter="url(#glow)"
          />
          <circle cx="150" cy="75" r="5" fill="#FF3333" filter="url(#glow)" />
        </g>

        {/* Center dot */}
        <circle cx="150" cy="75" r="3" fill="#FFFFFF" />
      </svg>

      {/* Heading display */}
      <div className="absolute text-center">
        <div className="text-2xl font-bold text-cyan-400">{Math.round(heading)}°</div>
        <div className="text-xs text-gray-400">Heading</div>
      </div>
    </div>
  )
}
