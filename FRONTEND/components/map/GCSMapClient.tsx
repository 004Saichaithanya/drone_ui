
"use client"

import { useEffect, useRef, useState } from "react"
import L from "leaflet"
import "leaflet/dist/leaflet.css"

const DRONE_ICON_HTML = `
  <svg viewBox="0 0 100 100" width="32" height="32">
    <circle cx="50" cy="50" r="8" fill="#00FF00" stroke="#00AA00" stroke-width="2"/>
    <line x1="50" y1="50" x2="20" y2="50" stroke="#00FF00" stroke-width="2"/>
    <line x1="50" y1="50" x2="80" y2="50" stroke="#00FF00" stroke-width="2"/>
    <line x1="50" y1="50" x2="50" y2="20" stroke="#00FF00" stroke-width="2"/>
    <line x1="50" y1="50" x2="50" y2="80" stroke="#00FF00" stroke-width="2"/>
    <circle cx="20" cy="50" r="4" fill="#FF0000"/>
    <circle cx="80" cy="50" r="4" fill="#FF0000"/>
    <circle cx="50" cy="20" r="4" fill="#FF0000"/>
    <circle cx="50" cy="80" r="4" fill="#FF0000"/>
  </svg>
`

export interface GCSMapClientProps {
  latitude: number
  longitude: number
  altitude: number
}

export function GCSMapClient({ latitude, longitude, altitude }: GCSMapClientProps) {
  const mapContainer = useRef<HTMLDivElement>(null)
  const map = useRef<L.Map | null>(null)
  const droneMarker = useRef<L.Marker | null>(null)
  const [mapReady, setMapReady] = useState(false)
  const previousPos = useRef({ lat: latitude || 28.545, lon: longitude || 77.192 })

  // Initialize map
  useEffect(() => {
    if (!mapContainer.current || map.current) return

    try {
      // Create map
      const startLat = latitude || 28.545
      const startLon = longitude || 77.192
      
      map.current = L.map(mapContainer.current, {
        center: [startLat, startLon],
        zoom: 18,
        attributionControl: false,
        zoomControl: true,
      })

      // Add tile layer
      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution: "&copy; OpenStreetMap",
        maxZoom: 19,
        minZoom: 1,
      }).addTo(map.current)

      // Create drone marker with custom icon
      const droneIcon = L.divIcon({
        html: `<div style="display: flex; align-items: center; justify-content: center;">${DRONE_ICON_HTML}</div>`,
        iconSize: [32, 32],
        iconAnchor: [16, 16],
        popupAnchor: [0, -16],
        className: "drone-marker",
      })

      droneMarker.current = L.marker([startLat, startLon], {
        icon: droneIcon,
        title: "Drone Position",
      })
        .addTo(map.current)
        .bindPopup(
          `<div style="font-size: 12px; color: #000;">
            <b>DRONE</b><br/>
            Lat: ${startLat.toFixed(4)}<br/>
            Lon: ${startLon.toFixed(4)}<br/>
            Alt: ${altitude.toFixed(1)}m
          </div>`
        )

      setMapReady(true)
      console.log("[Map] Initialized successfully")
    } catch (error) {
      console.error("[Map] Failed to initialize:", error)
    }
  }, [])

  // Update drone position with smooth animation
  useEffect(() => {
    if (!map.current || !droneMarker.current || !mapReady) return

    const currentLat = latitude || previousPos.current.lat
    const currentLon = longitude || previousPos.current.lon

    const hasLocationChanged =
      Math.abs(currentLat - previousPos.current.lat) > 0.00001 ||
      Math.abs(currentLon - previousPos.current.lon) > 0.00001

    if (hasLocationChanged && droneMarker.current) {
      const startPos = droneMarker.current.getLatLng()
      const endPos = { lat: currentLat, lng: currentLon }
      const duration = 500

      const startTime = Date.now()
      const animationInterval = setInterval(() => {
        const elapsed = Date.now() - startTime
        const progress = Math.min(elapsed / duration, 1)
        const easeProgress = 1 - (1 - progress) * (1 - progress)

        const interpolatedLat = startPos.lat + (endPos.lat - startPos.lat) * easeProgress
        const interpolatedLng = startPos.lng + (endPos.lng - startPos.lng) * easeProgress

        droneMarker.current?.setLatLng([interpolatedLat, interpolatedLng])

        if (progress === 1) {
          clearInterval(animationInterval)
        }
      }, 16)

      if (map.current) {
        map.current.setView([currentLat, currentLon], map.current.getZoom(), {
          animate: true,
          duration: 0.5,
        })
      }

      previousPos.current = { lat: currentLat, lon: currentLon }
    }

    // Update popup
    if (droneMarker.current) {
      droneMarker.current.setPopupContent(
        `<div style="font-size: 12px; color: #000;">
          <b>DRONE</b><br/>
          Lat: ${currentLat.toFixed(4)}<br/>
          Lon: ${currentLon.toFixed(4)}<br/>
          Alt: ${altitude.toFixed(1)}m
        </div>`
      )
    }
  }, [latitude, longitude, altitude, mapReady])

  return (
    <div
      ref={mapContainer}
      style={{
        width: "100%",
        height: "100%",
        position: "relative",
      }}
      className="bg-gray-800"
    />
  )
}
