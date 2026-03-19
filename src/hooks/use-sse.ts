"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { SSEClient } from "@/lib/sse-client";
import type { GatewayConfig, GatewayError, SSEMessage, SSEStatus } from "@/types";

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
  onStatusChange?: (status: SSEStatus, error?: GatewayError) => void;
}

interface UseSSEReturn {
  status: SSEStatus;
  messages: SSEMessage[];
  lastMessage: SSEMessage | null;
  lastError: GatewayError | null;
  connect: () => void;
  disconnect: () => void;
  reconnect: () => void;
  clearMessages: () => void;
}

/**
 * React hook for consuming Server-Sent Events from the OpenClaw Gateway.
 *
 * Supports dual authentication through the proxy chain:
 *   Traefik (443) → Nginx (Basic Auth) → Gateway (Token Auth)
 *
 * Usage:
 * ```tsx
 * const { status, messages, lastError } = useSSE({
 *   url: "https://srv1275939.tail66e5e9.ts.net/events",
 *   basicAuthUser: "dokploy",
 *   basicAuthPassword: "my-password",
 *   token: "gateway-token-here",
 *   events: ["content", "tool_call"],
 * });
 * ```
 */
export function useSSE(options: UseSSEOptions): UseSSEReturn {
  const {
    url,
    token,
    basicAuthUser,
    basicAuthPassword,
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
  const [lastError, setLastError] = useState<GatewayError | null>(null);

  const clientRef = useRef<SSEClient | null>(null);
  const onMessageRef = useRef(onMessage);
  const onStatusRef = useRef(onStatusChange);

  // Keep callback refs fresh
  onMessageRef.current = onMessage;
  onStatusRef.current = onStatusChange;

  // Initialize client — reconnects when any auth config changes
  useEffect(() => {
    const client = new SSEClient({
      url,
      token,
      basicAuthUser,
      basicAuthPassword,
      reconnectInterval,
      maxRetries,
    });
    clientRef.current = client;

    // Status listener with error forwarding
    const unsubStatus = client.onStatus((s, error) => {
      setStatus(s);
      if (error) {
        setLastError(error);
      } else if (s === "connected") {
        setLastError(null);
      }
      onStatusRef.current?.(s, error);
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
    // Reconnect when any auth-related config changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [url, token, basicAuthUser, basicAuthPassword]);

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
    lastError,
    connect,
    disconnect,
    reconnect,
    clearMessages,
  };
}
