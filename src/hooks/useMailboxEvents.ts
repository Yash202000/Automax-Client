import { useEffect, useRef } from "react";
import { apiClient } from "@/api/client";

export interface MailboxEvent {
  type:
    | "email.assigned"
    | "email.unassigned"
    | "email.updated"
    | "email.queue_changed";
  payload: {
    conversation_id?: number;
    em_ref?: string;
    subject?: string;
  };
}

const PING_MS = 30_000;
const RECONNECT_MS = 10_000;

export function useMailboxEvents(
  onEvent: (_event: MailboxEvent) => void,
  /** Missed events are not sent again. */
  onReconnect: () => void,
) {
  const handlers = useRef({ onEvent, onReconnect });
  useEffect(() => {
    handlers.current = { onEvent, onReconnect };
  });

  useEffect(() => {
    let stopped = false;
    let wasOpen = false;
    let socket: WebSocket | undefined;
    let ping: ReturnType<typeof setInterval> | undefined;
    let reconnect: ReturnType<typeof setTimeout> | undefined;

    const retry = () => {
      clearInterval(ping);
      if (!stopped) reconnect = setTimeout(connect, RECONNECT_MS);
    };

    const connect = async () => {
      try {
        // The old token may have expired.
        const { data } = await apiClient.get<{
          cintrix_url: string;
          token: string;
        }>("/cti/widget-token");
        if (stopped) return;
        const base = data.cintrix_url.replace(/\/$/, "").replace(/^http/, "ws");
        socket = new WebSocket(`${base}/api/v1/cti/ws`, ["bearer", data.token]);
      } catch {
        retry();
        return;
      }
      const current = socket;
      current.onopen = () => {
        if (wasOpen) handlers.current.onReconnect();
        wasOpen = true;
        ping = setInterval(
          () => current.send(JSON.stringify({ type: "ping" })),
          PING_MS,
        );
      };
      current.onmessage = (message) => {
        try {
          const event = JSON.parse(message.data);
          if (event?.type?.startsWith?.("email."))
            handlers.current.onEvent({ payload: {}, ...event });
        } catch {
          // Not JSON
        }
      };
      current.onclose = retry;
    };

    void connect();
    return () => {
      stopped = true;
      clearInterval(ping);
      clearTimeout(reconnect);
      socket?.close();
    };
  }, []);
}
