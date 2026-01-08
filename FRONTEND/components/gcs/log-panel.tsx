
"use client"

import { useMemo, useRef, useEffect } from "react"
import { useTelemetryStore } from "@/stores/telemetryStore"

interface LogPanelProps {
  type?: "drone" | "combined"
}

export function LogPanel({ type = "combined" }: LogPanelProps) {
  const logs = useTelemetryStore((s) => s.logs)
  const logsEndRef = useRef<HTMLDivElement>(null)

  const filteredLogs = useMemo(() => {
    if (type === "combined") return logs
    return logs.filter((log) => log.source === (type === "drone" ? "DRONE" : "GROUND"))
  }, [logs, type])

  // Auto-scroll to bottom
  useEffect(() => {
    logsEndRef.current?.scrollIntoView({ behavior: "smooth" })
  }, [filteredLogs])

  return (
    <div className="h-full bg-black text-[11px] font-mono overflow-y-auto flex flex-col">
      {filteredLogs.map((log, i) => (
        <div
          key={i}
          className={`px-2 py-0.5 border-b border-gray-700 ${
            log.level === "ERROR"
              ? "bg-red-900 text-red-200"
              : log.level === "WARN"
              ? "bg-yellow-900 text-yellow-200"
              : log.source === "GROUND"
              ? "bg-blue-900 text-blue-200"
              : "bg-gray-900 text-green-400"
          }`}
        >
          <span className="text-gray-500">[{log.time}]</span>
          <span className="text-blue-400"> {log.source}</span>
          <span className={log.level === "ERROR" ? "text-red-300" : log.level === "WARN" ? "text-yellow-300" : ""}>
            : {log.message}
          </span>
        </div>
      ))}

      {filteredLogs.length === 0 && (
        <div className="flex items-center justify-center h-full text-gray-500">
          <div>No logs yet...</div>
        </div>
      )}

      <div ref={logsEndRef} />
    </div>
  )
}
