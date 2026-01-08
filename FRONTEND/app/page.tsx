"use client"

import { useWebSocketClient } from "@/hooks/useWebSocketClient"
import GroundControlStation from "@/components/ground-control-station"

export default function Page() {
  // Initialize WebSocket connection
  useWebSocketClient()

  return <GroundControlStation />
}
