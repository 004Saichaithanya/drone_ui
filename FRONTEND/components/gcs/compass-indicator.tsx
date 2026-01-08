
"use client"

export interface CompassIndicatorProps {
  heading: number
}

export function CompassIndicator({ heading }: CompassIndicatorProps) {
  const normalizedHeading = ((heading % 360) + 360) % 360

  return (
    <svg viewBox="0 0 300 150" className="w-full h-full" style={{ background: "#1a1a1a" }}>
      {/* Compass rose background */}
      <defs>
        <linearGradient id="compassGrad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" style={{ stopColor: "#2a2a2a", stopOpacity: 1 }} />
          <stop offset="100%" style={{ stopColor: "#1a1a1a", stopOpacity: 1 }} />
        </linearGradient>
      </defs>

      <rect width="300" height="150" fill="url(#compassGrad)" />

      {/* Cardinal directions */}
      <g transform="translate(150, 75)">
        {/* Compass circle */}
        <circle r="70" fill="none" stroke="#00FF00" strokeWidth="2" />

        {/* Degree markers */}
        {[0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330].map((deg) => {
          const rad = (deg * Math.PI) / 180
          const x1 = 65 * Math.cos(rad)
          const y1 = 65 * Math.sin(rad)
          const x2 = 70 * Math.cos(rad)
          const y2 = 70 * Math.sin(rad)

          let label = ""
          if (deg === 0) label = "N"
          else if (deg === 90) label = "E"
          else if (deg === 180) label = "S"
          else if (deg === 270) label = "W"
          else label = (deg / 10).toString()

          return (
            <g key={deg}>
              <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="#00FF00" strokeWidth="1" />
              {[0, 90, 180, 270].includes(deg) && (
                <text
                  x={80 * Math.cos(rad)}
                  y={80 * Math.sin(rad)}
                  fill="#00FF00"
                  fontSize="14"
                  fontWeight="bold"
                  textAnchor="middle"
                  dominantBaseline="central"
                >
                  {label}
                </text>
              )}
            </g>
          )
        })}

        {/* Heading pointer (triangle) */}
        <polygon
          points="0,-60 -8,-40 8,-40"
          fill="#FF00FF"
          stroke="#FF00FF"
          transform={`rotate(${normalizedHeading})`}
        />

        {/* Center circle */}
        <circle r="5" fill="#FF00FF" />

        {/* Heading text */}
        <text
          y="50"
          fill="#00FF00"
          fontSize="16"
          fontWeight="bold"
          textAnchor="middle"
          dominantBaseline="central"
        >
          {normalizedHeading.toFixed(0)}°
        </text>
      </g>

      {/* Label */}
      <text x="150" y="20" fill="#00FF00" fontSize="12" fontWeight="bold" textAnchor="middle">
        HEADING
      </text>
    </svg>
  )
}
