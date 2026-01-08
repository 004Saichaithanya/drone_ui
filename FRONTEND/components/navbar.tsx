
"use client"

import { useTelemetryStore } from "@/stores/telemetryStore"
import { useEffect, useState } from "react"

export function NavBar() {
  const { droneGps, batteryPercent, missionState } = useTelemetryStore()
  const [uptime, setUptime] = useState("0s")
  const [isConnected, setIsConnected] = useState(false)
  const [fps, setFps] = useState(0)

  // Track connection status
  useEffect(() => {
    const checkConnection = () => {
      setIsConnected(typeof window !== "undefined")
    }
    checkConnection()
  }, [])

  // Calculate uptime
  useEffect(() => {
    const startTime = Date.now()
    const interval = setInterval(() => {
      const elapsed = Math.floor((Date.now() - startTime) / 1000)
      const minutes = Math.floor(elapsed / 60)
      const seconds = elapsed % 60
      setUptime(minutes > 0 ? `${minutes}m ${seconds}s` : `${seconds}s`)
    }, 1000)
    return () => clearInterval(interval)
  }, [])

  // Calculate FPS
  useEffect(() => {
    let frameCount = 0
    let lastTime = Date.now()

    const countFrame = () => {
      frameCount++
      const now = Date.now()
      if (now - lastTime >= 1000) {
        setFps(frameCount)
        frameCount = 0
        lastTime = now
      }
      requestAnimationFrame(countFrame)
    }
    countFrame()
  }, [])

  // Get mission status color
  const getMissionStatusColor = () => {
    switch (missionState) {
      case "IDLE":
        return "bg-gray-600"
      case "RTL":
        return "bg-yellow-600"
      case "LANDED":
        return "bg-green-600"
      default:
        return "bg-blue-600"
    }
  }

  // Get battery color
  const getBatteryColor = () => {
    if (batteryPercent > 50) return "text-green-400"
    if (batteryPercent > 25) return "text-yellow-400"
    return "text-red-400"
  }

  return (
    <>
      {/* Main NavBar */}
      <nav className="bg-gradient-to-r from-gray-900 via-blue-900 to-gray-900 border-b border-gray-700 py-3 px-6">
        <div className="flex items-center justify-between">
          {/* Left: Logo & Branding */}
          <div className="flex items-center gap-3">
            {/* Drone Logo SVG */}
            <svg width="40" height="40" viewBox="0 0 40 40" className="flex-shrink-0">
              {/* Outer circle */}
              <circle cx="20" cy="20" r="18" fill="none" stroke="#06B6D4" strokeWidth="2" />

              {/* Body (green) */}
              <rect x="17" y="15" width="6" height="10" fill="#10B981" rx="1" />

              {/* Propellers (magenta/pink) */}
              <line x1="20" y1="12" x2="20" y2="8" stroke="#EC4899" strokeWidth="2" strokeLinecap="round" />
              <line x1="20" y1="28" x2="20" y2="32" stroke="#EC4899" strokeWidth="2" strokeLinecap="round" />
              <line x1="12" y1="20" x2="8" y2="20" stroke="#EC4899" strokeWidth="2" strokeLinecap="round" />
              <line x1="28" y1="20" x2="32" y2="20" stroke="#EC4899" strokeWidth="2" strokeLinecap="round" />

              {/* Propeller arcs */}
              <circle cx="20" cy="10" r="3" fill="none" stroke="#EC4899" strokeWidth="1.5" opacity="0.5" />
              <circle cx="20" cy="30" r="3" fill="none" stroke="#EC4899" strokeWidth="1.5" opacity="0.5" />
              <circle cx="10" cy="20" r="3" fill="none" stroke="#EC4899" strokeWidth="1.5" opacity="0.5" />
              <circle cx="30" cy="20" r="3" fill="none" stroke="#EC4899" strokeWidth="1.5" opacity="0.5" />

              {/* Camera (small circle) */}
              <circle cx="20" cy="20" r="2" fill="#FF6B35" />

              {/* Antenna */}
              <line x1="23" y1="14" x2="26" y2="10" stroke="#06B6D4" strokeWidth="1.5" strokeLinecap="round" />
            </svg>

            {/* Brand Text */}
            <div className="flex flex-col">
              <div className="flex items-baseline gap-1">
                <span className="text-xl font-bold bg-gradient-to-r from-cyan-400 via-blue-400 to-purple-400 bg-clip-text text-transparent">
                  ASTRA
                </span>
                <span className="text-xl font-bold text-cyan-400">NIDAR</span>
              </div>
              <span className="text-xs text-gray-400">Autonomous Scouting & Tracking</span>
            </div>
          </div>

          {/* Center: Status Indicators */}
          <div className="flex items-center gap-8">
            {/* Mission Status */}
            <div className="flex flex-col items-center gap-1">
              <span className="text-xs text-gray-400 uppercase tracking-wide">Mission Status</span>
              <div className={`${getMissionStatusColor()} px-3 py-1 rounded text-sm font-bold text-white`}>
                {missionState?.toUpperCase() || "IDLE"}
              </div>
            </div>

            {/* GPS Lock */}
            <div className="flex flex-col items-center gap-1">
              <span className="text-xs text-gray-400 uppercase tracking-wide">GPS Lock</span>
              <span className="text-green-400 font-bold text-sm">ACTIVE</span>
            </div>

            {/* Signal Strength */}
            <div className="flex flex-col items-center gap-1">
              <span className="text-xs text-gray-400 uppercase tracking-wide">Signal</span>
              <div className="flex gap-1">
                <div className="w-1.5 h-4 bg-green-400 rounded-sm"></div>
                <div className="w-1.5 h-5 bg-green-400 rounded-sm"></div>
                <div className="w-1.5 h-6 bg-green-400 rounded-sm"></div>
              </div>
            </div>
          </div>

          {/* Right: Flight Info */}
          <div className="flex items-center gap-6">
            {/* Battery */}
            <div className="flex items-center gap-2">
              <svg width="18" height="18" viewBox="0 0 18 18" className={getBatteryColor()}>
                <rect x="2" y="4" width="12" height="10" rx="1" fill="none" stroke="currentColor" strokeWidth="1.5" />
                <rect x="14" y="7" width="2" height="4" fill="currentColor" />
                <rect x="3.5" y="5.5" width={batteryPercent / 100 * 9} height="7" fill="currentColor" opacity="0.8" />
              </svg>
              <span className={`font-mono font-bold text-sm ${getBatteryColor()}`}>
                {Math.round(batteryPercent)}%
              </span>
            </div>

            {/* Flight Time */}
            <div className="flex flex-col items-end gap-0.5">
              <span className="text-xs text-gray-400">Flight Time</span>
              <span className="text-sm font-mono font-bold text-cyan-400">12:45 min</span>
            </div>
          </div>
        </div>
      </nav>

      {/* Status Bar */}
      <div className="bg-gray-800 border-b border-gray-700 px-6 py-2 flex items-center justify-between text-xs text-gray-400">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1.5">
            <div className={`w-2 h-2 rounded-full ${isConnected ? "bg-green-500 animate-pulse" : "bg-red-500"}`}></div>
            <span>ws://localhost:8765</span>
          </div>
          <span>•</span>
          <span>Uptime: {uptime}</span>
        </div>
        <span>FPS: {fps}</span>
      </div>
    </>
  )
}
