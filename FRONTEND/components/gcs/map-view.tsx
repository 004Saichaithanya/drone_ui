
"use client"

import dynamic from "next/dynamic"
import { useState, useEffect } from "react"

// Dynamically import Leaflet component to avoid SSR issues
const DynamicMapComponent = dynamic(
  () => import("../map/GCSMapClient").then((mod) => mod.GCSMapClient),
  {
    loading: () => (
      <div className="flex items-center justify-center h-full bg-gray-800 text-gray-400">
        Loading map...
      </div>
    ),
    ssr: false,
  }
)

export interface MapViewProps {
  latitude: number
  longitude: number
  altitude: number
}

export function MapView({ latitude, longitude, altitude }: MapViewProps) {
  const [mounted, setMounted] = useState(false)

  useEffect(() => {
    setMounted(true)
  }, [])

  if (!mounted) {
    return (
      <div className="flex items-center justify-center h-full bg-gray-800 text-gray-400">
        Initializing map...
      </div>
    )
  }

  return (
    <DynamicMapComponent
      latitude={latitude}
      longitude={longitude}
      altitude={altitude}
    />
  )
}
