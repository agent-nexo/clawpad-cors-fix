"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { SSEClient } from "@/lib/sse-client";
import type { GatewayConfig, SSEMessage, SSEStatus } from "@/types";

interface UseSSEOptions extends GatewayConfig {
  /** Auto-connect on mount. Default: true */
  autoConnect?: boolean;
  /** Events to subscribe to. Default: ["*"] (all) */
  events?: string[];
  /** Max messages to keep in buffer. Default: 500 */
  maxMessages?: number;
  /** Callback fired on every received message */
  onMessage?: (message: SSEMessage) => void;
  /** Callback fired on status changes */
  onStatusChange?: (status: SSEStatus) => void;
}

interface UseSSEReturn {
  status: SSEStatus;
  messages: SSEMessage[];
  lastMessage: SSEMessage | null;
  connect: () => void;
  disconnect: () => void;
  reconnect: () => void;
  clearMessages: () => void;
}

/**
 * React hook for consuming Server-Sent Events from the OpenClaw Gateway.
 *
 * Usage:
 * ```tsx
 * const { status, messages, lastMessage } = useSSE({
 *   url: "http://localhost:8000/events",
 *   token: "my-gateway-token",
 *   events: ["content", "tool_call"],
 * });
 * ```
 */
export function useSSE(options: UseSSEOptions): UseSSEReturn {
  const {
    url,
    token,
    reconnectInterval,
    maxRetries,
    autoConnect = true,
    events = ["*"],
    maxMessages = 500,
    onMessage,
    onStatusChange,
  } = options;

  const [status, setStatus] = useState<SSEStatus>("disconnected");
  const [messages, setMessages] = useState<SSEMessage[]>([]);
  const [lastMessage, setLastMessage] = useState<SSEMessage | null>(null);

  const clientRef = useRef<SSEClient | null>(null);
  const onMessageRef = useRef(onMessage);
  const onStatusRef = useRef(onStatusChange);

  // Keep callback refs fresh
  onMessageRef.current = onMessage;
  onStatusRef.current = onStatusChange;

  // Initialize client
  useEffect(() => {
    const client = new SSEClient({
      url,
      token,
      reconnectInterval,
      maxRetries,
    });
    clientRef.current = client;

    // Status listener
    const unsubStatus = client.onStatus((s) => {
      setStatus(s);
      onStatusRef.current?.(s);
    });

    // Event listeners
    const unsubs = events.map((evt) =>
      client.on(evt, (msg) => {
        setLastMessage(msg);
        setMessages((prev) => {
          const next = [...prev, msg];
          return next.length > maxMessages
            ? next.slice(next.length - maxMessages)
            : next;
        });
        onMessageRef.current?.(msg);
      })
    );

    if (autoConnect) {
      client.connect();
    }

    return () => {
      unsubStatus();
      unsubs.forEach((u) => u());
      client.disconnect();
      clientRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [url, token]);

  const connect = useCallback(() => clientRef.current?.connect(), []);
  const disconnect = useCallback(() => clientRef.current?.disconnect(), []);
  const reconnect = useCallback(() => clientRef.current?.reconnect(), []);
  const clearMessages = useCallback(() => {
    setMessages([]);
    setLastMessage(null);
  }, []);

  return {
    status,
    messages,
    lastMessage,
    connect,
    disconnect,
    reconnect,
    clearMessages,
  };
}
