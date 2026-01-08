
"use client"

export interface ArtificialHorizonProps {
  pitch: number
  roll: number
}

export function ArtificialHorizon({ pitch, roll }: ArtificialHorizonProps) {
  return (
    <svg
      viewBox="0 0 300 300"
      className="w-full h-full"
      style={{ background: "radial-gradient(circle, #87CEEB 0%, #E0F6FF 50%, #FFE4B5 100%)" }}
    >
      {/* Pitch lines */}
      <g transform={`translate(150, 150) rotate(${roll})`}>
        {/* Sky and ground */}
        <rect x="-200" y="-200" width="400" height={200 + (pitch * 2)} fill="#87CEEB" />
        <rect x="-200" y={200 - (pitch * 2)} width="400" height={200 + (pitch * 2)} fill="#8B7355" />

        {/* Pitch reference lines */}
        {[-60, -45, -30, -15, 0, 15, 30, 45, 60].map((angle) => (
          <g key={angle} transform={`translate(0, ${(-angle - pitch) * 2})`} opacity="0.6">
            {angle === 0 ? (
              <line x1="-100" y1="0" x2="100" y2="0" stroke="white" strokeWidth="2" />
            ) : (
              <>
                <line x1="-60" y1="0" x2="60" y2="0" stroke="white" strokeWidth="1" />
                <text x="-80" y="6" fontSize="12" fill="white" textAnchor="middle">
                  {angle}°
                </text>
              </>
            )}
          </g>
        ))}
      </g>

      {/* Center markers and frame */}
      <circle cx="150" cy="150" r="100" fill="none" stroke="white" strokeWidth="2" />
      <line x1="130" y1="150" x2="170" y2="150" stroke="white" strokeWidth="2" />
      <line x1="150" y1="130" x2="150" y2="170" stroke="white" strokeWidth="2" />

      {/* Roll indicator arc */}
      <g>
        <circle cx="150" cy="60" r="50" fill="none" stroke="white" strokeWidth="1" />
        <text x="150" y="50" fontSize="12" fill="white" textAnchor="middle">
          0°
        </text>
        <polygon
          points={`150,60 145,40 155,40`}
          fill="white"
          transform={`rotate(${roll} 150 150)`}
        />
      </g>

      {/* Pitch and Roll display */}
      <text x="150" y="270" fontSize="14" fill="white" textAnchor="middle" fontWeight="bold">
        PITCH: {pitch.toFixed(1)}° ROLL: {roll.toFixed(1)}°
      </text>
    </svg>
  )
}
