"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { io, type Socket } from "socket.io-client";

interface RealtimeContextValue {
  socket: Socket | null;
  connected: boolean;
  presence: number;
}

const RealtimeContext = createContext<RealtimeContextValue>({
  socket: null,
  connected: false,
  presence: 0,
});

export function useRealtime(): RealtimeContextValue {
  return useContext(RealtimeContext);
}

export function RealtimeProvider({ children }: { children: ReactNode }) {
  const [socket, setSocket] = useState<Socket | null>(null);
  const [connected, setConnected] = useState(false);
  const [presence, setPresence] = useState(0);

  useEffect(() => {
    const configured = process.env.NEXT_PUBLIC_REALTIME_URL;
    const url =
      configured ||
      (window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1"
        ? "http://localhost:4001"
        : window.location.origin);
    const client = io(url, {
      path: "/ws",
      withCredentials: true,
      transports: ["websocket", "polling"],
      reconnection: true,
      reconnectionDelayMax: 10_000,
    });
    setSocket(client);
    const heartbeat = window.setInterval(() => {
      if (client.connected) client.emit("presence:ping", {});
    }, 30_000);

    client.on("connect", () => {
      setConnected(true);
      client.emit("presence:ping", {});
    });
    client.on("disconnect", () => setConnected(false));
    client.on("presence:count", (payload: { count?: number }) => {
      setPresence(payload.count ?? 0);
    });

    return () => {
      window.clearInterval(heartbeat);
      client.disconnect();
    };
  }, []);

  return (
    <RealtimeContext.Provider value={{ socket, connected, presence }}>
      {children}
    </RealtimeContext.Provider>
  );
}
