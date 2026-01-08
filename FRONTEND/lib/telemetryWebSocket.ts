import { useTelemetryStore } from "@/stores/telemetryStore";

class DroneWebSocketClient {
  private ws: WebSocket | null = null;
  private url: string;
  private reconnectInterval: number = 3000;
  private reconnectTimer: NodeJS.Timeout | null = null;
  private lastMessageTime: number = 0;

  constructor(url: string = "ws://localhost:8765") {
    this.url = url;
  }

  /**
   * Connect to the WebSocket server
   */
  public connect(): Promise<void> {
    return new Promise((resolve, reject) => {
      try {
        this.ws = new WebSocket(this.url);
        this.ws.binaryType = "arraybuffer";

        this.ws.onopen = () => {
          console.log("[DroneWS] Connected to backend at " + this.url);
          if (this.reconnectTimer) {
            clearInterval(this.reconnectTimer);
            this.reconnectTimer = null;
          }
          resolve();
        };

        this.ws.onmessage = (event) => {
          try {
            this.lastMessageTime = Date.now();
            const message = JSON.parse(event.data);
            this.handleMessage(message);
          } catch (e) {
            console.error("[DroneWS] Failed to parse message:", e, "Raw:", event.data);
          }
        };

        this.ws.onerror = (error) => {
          console.error("[DroneWS] WebSocket error:", error);
          reject(error);
        };

        this.ws.onclose = () => {
          console.log("[DroneWS] Disconnected, attempting reconnect...");
          this.ws = null;
          this.attemptReconnect();
        };
      } catch (e) {
        console.error("[DroneWS] Failed to create WebSocket:", e);
        reject(e);
      }
    });
  }

  /**
   * Disconnect from the WebSocket server
   */
  public disconnect(): void {
    if (this.reconnectTimer) {
      clearInterval(this.reconnectTimer);
      this.reconnectTimer = null;
    }

    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }

    console.log("[DroneWS] Disconnected");
  }

  /**
   * Attempt to reconnect to the server
   */
  private attemptReconnect(): void {
    if (this.reconnectTimer) {
      clearInterval(this.reconnectTimer);
    }

    this.reconnectTimer = setInterval(() => {
      console.log("[DroneWS] Reconnecting...");
      this.connect().catch(() => {
        // Retry will happen on next interval
      });
    }, this.reconnectInterval);
  }

  /**
   * Send a command to the backend
   */
  public sendCommand(command: string): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      const message = JSON.stringify({
        action: "command",
        data: { command },
      });
      this.ws.send(message);
      console.log("[DroneWS] Sent command:", command);
    } else {
      console.warn("[DroneWS] WebSocket not connected, cannot send command");
    }
  }

  /**
   * Handle incoming messages
   */
  private handleMessage(message: any): void {
    const store = useTelemetryStore.getState();

    if (message.action === "log") {
      // Handle log message
      const logData = message.data;
      store.addLog({
        time: logData.time || new Date().toLocaleTimeString(),
        source: logData.source === "GROUND" ? "GROUND" : "DRONE",
        level: logData.level || "INFO",
        message: logData.message || "",
      });
    } else if (message.action === "telemetry") {
      // Handle telemetry message (incremental update)
      const telem = message.data;
      
      // Build state update with only the fields that exist in the message
      const update: any = {};
      
      if (telem.speed !== undefined) update.speed = telem.speed;
      if (telem.heading !== undefined) update.heading = telem.heading;
      if (telem.pitch !== undefined) update.pitch = telem.pitch;
      if (telem.roll !== undefined) update.roll = telem.roll;
      
      if (telem.droneGps) {
        update.droneGps = {
          lat: telem.droneGps.lat ?? store.droneGps.lat,
          lon: telem.droneGps.lon ?? store.droneGps.lon,
          alt: telem.droneGps.alt ?? store.droneGps.alt,
        };
      }
      
      if (telem.droneArmed !== undefined) update.droneArmed = telem.droneArmed;
      if (telem.droneFlying !== undefined) update.droneFlying = telem.droneFlying;
      
      // Update store
      store.setState(update);
    }
  }

  /**
   * Check if connected
   */
  public isConnected(): boolean {
    return this.ws !== null && this.ws.readyState === WebSocket.OPEN;
  }
}

export const droneWebSocketClient = new DroneWebSocketClient();
