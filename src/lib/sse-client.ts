import type { GatewayConfig, SSEMessage } from "@/types";

export type SSEEventHandler = (message: SSEMessage) => void;
export type SSEStatusHandler = (
  status: "connecting" | "connected" | "disconnected" | "error"
) => void;

/**
 * Robust SSE client for the OpenClaw Gateway (FastAPI).
 *
 * Features:
 * - Automatic reconnection with exponential backoff
 * - Token-based auth via query params or headers
 * - Last-Event-ID support for resumable streams
 * - Configurable max retries
 */
export class SSEClient {
  private eventSource: EventSource | null = null;
  private config: Required<GatewayConfig>;
  private retryCount = 0;
  private retryTimer: ReturnType<typeof setTimeout> | null = null;
  private lastEventId: string | null = null;
  private listeners: Map<string, Set<SSEEventHandler>> = new Map();
  private statusListeners: Set<SSEStatusHandler> = new Set();
  private _isConnected = false;

  constructor(config: GatewayConfig) {
    this.config = {
      url: config.url,
      token: config.token ?? "",
      reconnectInterval: config.reconnectInterval ?? 3000,
      maxRetries: config.maxRetries ?? 10,
    };
  }

  get isConnected(): boolean {
    return this._isConnected;
  }

  /**
   * Register a handler for a specific SSE event type.
   * Use "*" to listen to all events.
   */
  on(event: string, handler: SSEEventHandler): () => void {
    if (!this.listeners.has(event)) {
      this.listeners.set(event, new Set());
    }
    this.listeners.get(event)!.add(handler);

    return () => {
      this.listeners.get(event)?.delete(handler);
    };
  }

  /** Subscribe to connection status changes. */
  onStatus(handler: SSEStatusHandler): () => void {
    this.statusListeners.add(handler);
    return () => this.statusListeners.delete(handler);
  }

  /** Open the SSE connection. */
  connect(): void {
    this.disconnect();
    this.emitStatus("connecting");

    const url = new URL(this.config.url);
    if (this.config.token) {
      url.searchParams.set("token", this.config.token);
    }
    if (this.lastEventId) {
      url.searchParams.set("lastEventId", this.lastEventId);
    }

    const es = new EventSource(url.toString());
    this.eventSource = es;

    es.onopen = () => {
      this._isConnected = true;
      this.retryCount = 0;
      this.emitStatus("connected");
    };

    es.onerror = () => {
      this._isConnected = false;
      es.close();
      this.eventSource = null;
      this.emitStatus("error");
      this.scheduleReconnect();
    };

    // Default message handler (event: message)
    es.onmessage = (ev) => {
      this.handleEvent("message", ev);
    };

    // Register named event listeners for common gateway events
    const knownEvents = [
      "heartbeat",
      "session",
      "tool_call",
      "tool_result",
      "content",
      "error",
      "status",
      "stream_start",
      "stream_end",
    ];
    for (const evt of knownEvents) {
      es.addEventListener(evt, (ev) => this.handleEvent(evt, ev as MessageEvent));
    }
  }

  /** Gracefully close the connection. */
  disconnect(): void {
    if (this.retryTimer) {
      clearTimeout(this.retryTimer);
      this.retryTimer = null;
    }
    if (this.eventSource) {
      this.eventSource.close();
      this.eventSource = null;
    }
    this._isConnected = false;
    this.emitStatus("disconnected");
  }

  /** Reset retry counter and reconnect. */
  reconnect(): void {
    this.retryCount = 0;
    this.connect();
  }

  // ── Internal ──

  private handleEvent(event: string, ev: MessageEvent): void {
    if (ev.lastEventId) {
      this.lastEventId = ev.lastEventId;
    }

    const message: SSEMessage = {
      id: ev.lastEventId || undefined,
      event,
      data: ev.data,
      timestamp: new Date(),
    };

    // Fire specific listeners
    this.listeners.get(event)?.forEach((h) => h(message));
    // Fire wildcard listeners
    this.listeners.get("*")?.forEach((h) => h(message));
  }

  private emitStatus(
    status: "connecting" | "connected" | "disconnected" | "error"
  ): void {
    this.statusListeners.forEach((h) => h(status));
  }

  private scheduleReconnect(): void {
    if (this.retryCount >= this.config.maxRetries) {
      this.emitStatus("disconnected");
      return;
    }

    const delay = Math.min(
      this.config.reconnectInterval * Math.pow(2, this.retryCount),
      30_000
    );
    this.retryCount++;

    this.retryTimer = setTimeout(() => {
      this.connect();
    }, delay);
  }
}
