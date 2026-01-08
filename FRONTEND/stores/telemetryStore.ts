import { create } from "zustand"

interface TelemetryState {
  droneGps: { lat: number; lon: number; alt: number }
  speed: number
  heading: number
  pitch: number
  roll: number
  droneArmed: boolean
  droneFlying: boolean
  batteryPercent: number
  humanDetected: boolean
  detectionCount: number
  logs: Array<{ timestamp: string; message: string }>
  missionState?: string
  setState: (state: Partial<TelemetryState>) => void
  sendCommand: (command: string) => void
  addLog: (message: string) => void
}

export const useTelemetryStore = create<TelemetryState>((set) => ({
  droneGps: { lat: 37.7749, lon: -122.4194, alt: 0 },
  speed: 0,
  heading: 0,
  pitch: 0,
  roll: 0,
  droneArmed: false,
  droneFlying: false,
  batteryPercent: 100,
  humanDetected: false,
  detectionCount: 0,
  logs: [],
  missionState: "IDLE",

  setState: (newState) =>
    set((state) => ({
      ...state,
      ...newState,
    })),

  sendCommand: (command) => {
    if (typeof window !== "undefined") {
      window.dispatchEvent(
        new CustomEvent("sendCommand", { detail: { command } })
      )
    }
  },

  addLog: (message) =>
    set((state) => {
      const timestamp = new Date().toLocaleTimeString()
      const newLogs = [...state.logs, { timestamp, message }]
      return {
        logs: newLogs.slice(-200),
      }
    }),
}))
