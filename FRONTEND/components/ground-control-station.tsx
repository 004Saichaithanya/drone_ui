"use client"

import { useEffect, useRef, useState } from "react"
import { useTelemetryStore } from "@/stores/telemetryStore"
import { NavBar } from "./navbar"
import {ArtificialHorizon} from "./gcs/artificial-horizon"
import {CompassIndicator} from "./gcs/compass-indicator"
import {MapView} from "./gcs/map-view"
import {StatusBar} from "./gcs/status-bar"
import {LogPanel} from "./gcs/log-panel"
import { BatteryStatus } from "./battery-status"
import { AltitudeIndicator } from "./altitude-indicator"

type MissionState = "IDLE" | "PING" | "ARM" | "GYRO_CHECK" | "TAKEOFF" | "SCOUT" | "RTL" | "LANDED"

export default function GroundControlStation() {
  const [missionState, setMissionState] = useState<MissionState>("IDLE")
  const [isRunning, setIsRunning] = useState(false)
  const [scoutElapsedTime, setScoutElapsedTime] = useState(0)
  const [gyroCheckCount, setGyroCheckCount] = useState(0)
  const missionIntervalRef = useRef<NodeJS.Timeout | null>(null)
  const scoutTimerRef = useRef<NodeJS.Timeout | null>(null)
  const rtlStartTimeRef = useRef<number>(0)
  const lastGyroLogRef = useRef<number>(0)
  const RTL_TIMEOUT_MS = 30000

  const {
    droneGps,
    speed,
    heading,
    pitch,
    roll,
    droneArmed,
    droneFlying,
    batteryPercent,
    humanDetected,
    detectionCount,
    logs,
    sendCommand,
    setState,
    addLog,
  } = useTelemetryStore()

  // Listen for telemetry updates (for gyro and scouting_done signals)
  useEffect(() => {
    const handleTelemetryUpdate = (event: any) => {
      const telemetry = event.detail
      
      // Update gyro check count from telemetry
      if (telemetry.gyro_check_count !== undefined) {
        console.log("[GCS-TELEMETRY] Gyro:", telemetry.gyro_check_count, "Stable:", telemetry.gyro_stable)
        setGyroCheckCount(telemetry.gyro_check_count)
      }
      
      // Check if scouting is done (signal from PI)
      if (missionState === "SCOUT" && telemetry.scouting_done === true) {
        console.log("[GCS] PI signaled scouting complete")
        addLog("========== SCOUTING COMPLETED ==========")
        addLog(`Total human detections: ${detectionCount}`)
        addLog("Scouting duration: " + (scoutElapsedTime / 1000).toFixed(1) + "s")
        addLog("Waiting for manual RTL command...")
        
        if (scoutTimerRef.current) {
          clearInterval(scoutTimerRef.current)
          scoutTimerRef.current = null
        }
        setScoutElapsedTime(0)
      }
    }
    
    window.addEventListener("telemetryUpdate", handleTelemetryUpdate)
    return () => window.removeEventListener("telemetryUpdate", handleTelemetryUpdate)
  }, [missionState, detectionCount, scoutElapsedTime, addLog])

  const handleStartMission = () => {
    setGyroCheckCount(0)
    setScoutElapsedTime(0)
    setIsRunning(true)
    setMissionState("PING")
    addLog("========== MISSION STARTED ==========")
  }

  const handleAbortMission = () => {
    console.log("[ABORT] State:", missionState, "Flying:", droneFlying, "Armed:", droneArmed)
    
    // During SCOUT: trigger RTL
    if (missionState === "SCOUT") {
      if (scoutTimerRef.current) {
        clearInterval(scoutTimerRef.current)
        scoutTimerRef.current = null
      }
      addLog("Initiating RTL - returning to home")
      rtlStartTimeRef.current = Date.now()
      sendCommand("RTL")
      setMissionState("RTL")
      setScoutElapsedTime(0)
      return
    }
    
    // During other phases: abort
    if (droneFlying || droneArmed) {
      sendCommand("RTL")
      setMissionState("RTL")
      rtlStartTimeRef.current = Date.now()
      setIsRunning(false)
      addLog("=== USER ABORT - RTL INITIATED ===")
    } else {
      setMissionState("IDLE")
      setIsRunning(false)
      addLog("Mission stopped")
    }
  }

  useEffect(() => {
    if (!isRunning || missionState === "IDLE" || missionState === "LANDED") {
      if (missionIntervalRef.current) {
        clearInterval(missionIntervalRef.current)
        missionIntervalRef.current = null
      }
      if (scoutTimerRef.current) {
        clearInterval(scoutTimerRef.current)
        scoutTimerRef.current = null
      }
      return
    }

    missionIntervalRef.current = setInterval(() => {
      switch (missionState) {
        case "PING":
          console.log("[MISSION] PING")
          sendCommand("PING")
          addLog("Sent PING command")
          setMissionState("ARM")
          break

        case "ARM":
          console.log("[MISSION] ARM")
          sendCommand("ARM")
          addLog("Sent ARM command")
          addLog("Starting gyro stability check...")
          setMissionState("GYRO_CHECK")
          lastGyroLogRef.current = 0
          break

        case "GYRO_CHECK":
          console.log("[MISSION] GYRO_CHECK - count:", gyroCheckCount, "stable:", droneArmed)
          
          // Log progress every second (only once per second to avoid spam)
          const now = Date.now()
          if (now - lastGyroLogRef.current > 1000) {
            if (gyroCheckCount < 5) {
              addLog(`Gyro check ${gyroCheckCount}/5 stable...`)
            }
            lastGyroLogRef.current = now
          }
          
          // Wait until gyro count reaches 5
          if (gyroCheckCount >= 5) {
            console.log("[MISSION] Gyro stable (5/5) - moving to TAKEOFF")
            addLog("Gyro stable! Proceeding to takeoff")
            setMissionState("TAKEOFF")
          }
          break

        case "TAKEOFF":
          console.log("[MISSION] TAKEOFF")
          sendCommand("TAKEOFF:4")
          addLog("Sent TAKEOFF:4 command")
          setMissionState("SCOUT")
          break

        case "SCOUT":
          if (droneFlying) {
            if (scoutElapsedTime === 0 && scoutTimerRef.current === null) {
              sendCommand("SCOUT")
              addLog("========== SCOUT MISSION STARTED ==========")
              addLog("Waiting for PI to complete scouting (visiting all waypoints)")
              addLog("(PI will signal SCOUTING_DONE when complete)")
              
              // Start elapsed time counter
              scoutTimerRef.current = setInterval(() => {
                setScoutElapsedTime(prev => prev + 100)
              }, 100)
            }
          }
          break

        case "RTL":
          const rtlElapsed = Date.now() - rtlStartTimeRef.current
          console.log(`[RTL] Flying: ${droneFlying}, Armed: ${droneArmed}, Alt: ${droneGps.alt.toFixed(1)}m`)
          
          if (!droneFlying && !droneArmed) {
            console.log("[MISSION] Drone landed and disarmed")
            addLog("Drone landed successfully!")
            addLog("========== MISSION COMPLETE ==========")
            setMissionState("LANDED")
            setIsRunning(false)
          } else if (rtlElapsed > RTL_TIMEOUT_MS) {
            console.log("[ERROR] RTL timeout - forcing disarm")
            addLog("RTL timeout - forcing disarm")
            sendCommand("DISARM")
            setMissionState("LANDED")
            setIsRunning(false)
          }
          break

        case "LANDED":
          setIsRunning(false)
          break
      }
    }, 2000)

    return () => {
      if (missionIntervalRef.current) {
        clearInterval(missionIntervalRef.current)
      }
    }
  }, [isRunning, missionState, droneFlying, droneArmed, sendCommand, addLog, droneGps.alt, gyroCheckCount, scoutElapsedTime])

  useEffect(() => {
    setState({ missionState } as any)
  }, [missionState, setState])

  const scoutTimeFormatted = (scoutElapsedTime / 1000).toFixed(1)

  return (
    <div className="w-full h-screen bg-gray-900 text-white flex flex-col">
      <NavBar />

      <div className="flex-1 flex gap-4 p-4 overflow-hidden">
        <div className="w-80 flex flex-col gap-4 overflow-y-auto">
          <BatteryStatus />
          <AltitudeIndicator />
          
          <div className="bg-gray-800 rounded-lg p-4 border border-gray-700">
            <h3 className="text-sm font-semibold mb-4 text-gray-300 uppercase tracking-wide">
              Mission Control
            </h3>
            
            {/* Gyro check display */}
            {missionState === "GYRO_CHECK" && (
              <div className="mb-3 bg-blue-900 p-3 rounded border border-blue-500">
                <div className="text-xs text-blue-300 mb-1">GYRO STABILITY CHECK</div>
                <div className="text-3xl font-bold text-blue-400 text-center">{gyroCheckCount}/5</div>
                <div className="w-full bg-blue-800 h-2 rounded mt-2">
                  <div 
                    className="bg-blue-400 h-2 rounded transition-all" 
                    style={{ width: `${(gyroCheckCount / 5) * 100}%` }}
                  />
                </div>
              </div>
            )}
            
            {/* Scout elapsed time display */}
            {missionState === "SCOUT" && scoutElapsedTime > 0 && (
              <div className="mb-3 bg-yellow-900 p-3 rounded border border-yellow-500">
                <div className="text-xs text-yellow-300 mb-1">SCOUTING IN PROGRESS</div>
                <div className="text-3xl font-bold text-yellow-400 text-center">{scoutTimeFormatted}s</div>
                <div className="text-xs text-yellow-300 text-center mt-1">PI visiting waypoints...</div>
              </div>
            )}
            
            <div className="space-y-2">
              <button
                onClick={handleStartMission}
                disabled={isRunning}
                className="w-full bg-gradient-to-r from-green-600 to-emerald-600 hover:from-green-700 hover:to-emerald-700 disabled:from-gray-600 disabled:to-gray-700 disabled:cursor-not-allowed px-4 py-3 rounded font-bold transition shadow-lg shadow-green-500/30 disabled:shadow-none"
              >
                START MISSION
              </button>
              <button
                onClick={handleAbortMission}
                disabled={missionState === "IDLE" || missionState === "LANDED" || !isRunning}
                className={`w-full px-4 py-3 rounded font-bold transition shadow-lg ${
                  missionState === "IDLE" || missionState === "LANDED" || !isRunning
                    ? "bg-gray-600 cursor-not-allowed shadow-none"
                    : "bg-gradient-to-r from-red-600 to-pink-600 hover:from-red-700 hover:to-pink-700 shadow-red-500/30 cursor-pointer"
                }`}
              >
                {missionState === "SCOUT" ? "ABORT & RTL" : missionState === "RTL" ? "RETURNING..." : "ABORT / RTL"}
              </button>
            </div>
          </div>
        </div>

        <div className="flex-1 bg-gray-800 border border-gray-700 rounded-lg overflow-hidden">
          <MapView />
        </div>

        <div className="w-96 flex flex-col gap-4 overflow-y-auto">
          <div className="bg-gray-800 rounded-lg p-4 border border-gray-700 h-64">
            <h3 className="text-sm font-semibold mb-2 text-gray-300">Attitude</h3>
            <ArtificialHorizon pitch={pitch} roll={roll} />
          </div>

          <div className="bg-gray-800 rounded-lg p-4 border border-gray-700 flex-1 min-h-48">
            <CompassIndicator />
          </div>

          <div className="bg-gray-800 rounded-lg p-4 border border-gray-700">
            <h3 className="text-sm font-semibold mb-3 text-gray-300 uppercase tracking-wide">
              GPS & Detection
            </h3>
            <div className="space-y-2 text-sm">
              <div className="bg-gray-900 p-2 rounded">
                <div className="text-gray-400 text-xs">Latitude</div>
                <div className="text-cyan-400 font-mono text-xs">{droneGps.lat.toFixed(6)}</div>
              </div>
              
              <div className="bg-gray-900 p-2 rounded">
                <div className="text-gray-400 text-xs">Longitude</div>
                <div className="text-cyan-400 font-mono text-xs">{droneGps.lon.toFixed(6)}</div>
              </div>
              
              <div className="flex justify-between pt-2 border-t border-gray-700">
                <span className="text-gray-400">Humans Detected:</span>
                <span className={humanDetected ? "text-red-400 font-bold animate-pulse" : "text-green-400 font-bold"}>
                  {humanDetected ? "YES" : "NO"}
                </span>
              </div>
              
              <div className="flex justify-between">
                <span className="text-gray-400">Total Detections:</span>
                <span className="text-yellow-400 font-bold">{detectionCount}</span>
              </div>
            </div>
          </div>

          <div className="bg-gray-800 rounded-lg p-4 border border-gray-700">
            <h3 className="text-sm font-semibold mb-3 text-gray-300 uppercase tracking-wide">
              Flight Status
            </h3>
            <div className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-gray-400">Armed:</span>
                <span className={droneArmed ? "text-green-400 font-bold" : "text-red-400 font-bold"}>
                  {droneArmed ? "YES" : "NO"}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-400">Flying:</span>
                <span className={droneFlying ? "text-green-400 font-bold" : "text-red-400 font-bold"}>
                  {droneFlying ? "YES" : "NO"}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-400">Altitude:</span>
                <span className="text-cyan-400 font-mono">{droneGps.alt.toFixed(1)} m</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-400">Mission:</span>
                <span className={`font-mono font-bold ${
                  missionState === "SCOUT" ? "text-yellow-400 animate-pulse" :
                  missionState === "RTL" ? "text-red-400" :
                  missionState === "LANDED" ? "text-green-400" :
                  missionState === "GYRO_CHECK" ? "text-cyan-400" :
                  "text-blue-400"
                }`}>
                  {missionState}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="h-32 bg-gray-800 border-t border-gray-700 overflow-hidden">
        <LogPanel logs={logs} />
      </div>
    </div>
  )
}
