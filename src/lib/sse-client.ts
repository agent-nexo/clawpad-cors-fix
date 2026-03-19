import type { GatewayConfig, GatewayError, GatewayErrorKind, SSEMessage } from "@/types";

export type SSEEventHandler = (message: SSEMessage) => void;
export type SSEStatusHandler = (
  status: "connecting" | "connected" | "disconnected" | "error",
  error?: GatewayError
) => void;

/**
 * Fetch-based SSE client for the OpenClaw Gateway.
 *
 * Uses fetch() + ReadableStream instead of native EventSource so we can
 * send custom headers — required for Nginx Basic Auth + Gateway Token
 * through the proxy chain:
 *
 *   Traefik (443) → Nginx (8080, Basic Auth) → Gateway (18789, Token Auth)
 *
 * Features:
 * - Dual auth: Basic Auth header + Gateway token query param
 * - Automatic reconnection with exponential backoff
 * - Last-Event-ID support for resumable streams
 * - Structured error classification (auth vs token vs network)
 */
export class SSEClient {
  private abortController: AbortController | null = null;
  private config: Required<
    Pick<GatewayConfig, "url" | "token" | "reconnectInterval" | "maxRetries"> &
    { basicAuthUser: string; basicAuthPassword: string }
  >;
  private retryCount = 0;
  private retryTimer: ReturnType<typeof setTimeout> | null = null;
  private lastEventId: string | null = null;
  private listeners: Map<string, Set<SSEEventHandler>> = new Map();
  private statusListeners: Set<SSEStatusHandler> = new Set();
  private _isConnected = false;
  private _lastError: GatewayError | null = null;

  constructor(config: GatewayConfig) {
    this.config = {
      url: config.url,
      token: config.token ?? "",
      basicAuthUser: config.basicAuthUser ?? "",
      basicAuthPassword: config.basicAuthPassword ?? "",
      reconnectInterval: config.reconnectInterval ?? 3000,
      maxRetries: config.maxRetries ?? 10,
    };
  }

  get isConnected(): boolean {
    return this._isConnected;
  }

  get lastError(): GatewayError | null {
    return this._lastError;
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

  /** Build the auth headers for the proxy chain. */
  private buildHeaders(): Record<string, string> {
    const headers: Record<string, string> = {
      Accept: "text/event-stream",
      "Cache-Control": "no-cache",
    };

    // Nginx Basic Auth
    if (this.config.basicAuthUser) {
      const credentials = btoa(
        `${this.config.basicAuthUser}:${this.config.basicAuthPassword}`
      );
      headers["Authorization"] = `Basic ${credentials}`;
    }

    // Last-Event-ID for resumption
    if (this.lastEventId) {
      headers["Last-Event-ID"] = this.lastEventId;
    }

    return headers;
  }

  /** Build the full URL with gateway token as query param. */
  private buildUrl(): string {
    const url = new URL(this.config.url);
    if (this.config.token) {
      url.searchParams.set("token", this.config.token);
    }
    if (this.lastEventId) {
      url.searchParams.set("lastEventId", this.lastEventId);
    }
    return url.toString();
  }

  /** Classify HTTP errors into structured GatewayError. */
  private classifyError(status?: number, body?: string): GatewayError {
    if (status === 401) {
      return {
        kind: "basic_auth_failed",
        message:
          "Nginx Basic Auth failed — check your username and password.",
        status,
      };
    }
    if (status === 403) {
      return {
        kind: "gateway_token_invalid",
        message:
          "Gateway rejected the token — verify your Gateway Token is correct.",
        status,
      };
    }
    if (!status || status === 0) {
      return {
        kind: "network_error",
        message: "Network error — cannot reach the gateway. Check the URL and your connection.",
      };
    }
    return {
      kind: "unknown",
      message: body || `Unexpected error (HTTP ${status})`,
      status,
    };
  }

  /** Open the SSE connection using fetch + ReadableStream. */
  async connect(): Promise<void> {
    this.disconnect();
    this.emitStatus("connecting");

    const controller = new AbortController();
    this.abortController = controller;

    try {
      const response = await fetch(this.buildUrl(), {
        headers: this.buildHeaders(),
        signal: controller.signal,
        credentials: "omit", // We handle auth ourselves via headers
      });

      if (!response.ok) {
        const body = await response.text().catch(() => "");
        const error = this.classifyError(response.status, body);
        this._lastError = error;
        this._isConnected = false;
        this.emitStatus("error", error);

        // Don't retry on auth errors — user needs to fix credentials
        if (error.kind === "basic_auth_failed" || error.kind === "gateway_token_invalid") {
          this.emitStatus("disconnected", error);
          return;
        }

        this.scheduleReconnect();
        return;
      }

      // Connected successfully
      this._isConnected = true;
      this._lastError = null;
      this.retryCount = 0;
      this.emitStatus("connected");

      // Read the SSE stream
      const reader = response.body?.getReader();
      if (!reader) {
        throw new Error("Response body is not readable");
      }

      const decoder = new TextDecoder();
      let buffer = "";

      while (true) {
        const { done, value } = await reader.read();

        if (done || controller.signal.aborted) {
          break;
        }

        buffer += decoder.decode(value, { stream: true });

        // Parse SSE frames from buffer
        const lines = buffer.split("\n");
        // Keep the last incomplete line in the buffer
        buffer = lines.pop() ?? "";

        let currentEvent = "message";
        let currentData = "";
        let currentId: string | undefined;

        for (const line of lines) {
          if (line.startsWith("event:")) {
            currentEvent = line.slice(6).trim();
          } else if (line.startsWith("data:")) {
            currentData += (currentData ? "\n" : "") + line.slice(5).trim();
          } else if (line.startsWith("id:")) {
            currentId = line.slice(3).trim();
            this.lastEventId = currentId;
          } else if (line === "") {
            // Empty line = end of event
            if (currentData) {
              this.handleEvent(currentEvent, currentData, currentId);
            }
            currentEvent = "message";
            currentData = "";
            currentId = undefined;
          }
        }
      }

      // Stream ended normally
      this._isConnected = false;
      if (!controller.signal.aborted) {
        this.emitStatus("disconnected");
        this.scheduleReconnect();
      }
    } catch (err: unknown) {
      if (err instanceof DOMException && err.name === "AbortError") {
        // Intentional disconnect
        return;
      }

      const error = this.classifyError(0);
      this._lastError = error;
      this._isConnected = false;
      this.emitStatus("error", error);
      this.scheduleReconnect();
    }
  }

  /** Gracefully close the connection. */
  disconnect(): void {
    if (this.retryTimer) {
      clearTimeout(this.retryTimer);
      this.retryTimer = null;
    }
    if (this.abortController) {
      this.abortController.abort();
      this.abortController = null;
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

  private handleEvent(event: string, data: string, id?: string): void {
    const message: SSEMessage = {
      id,
      event,
      data,
      timestamp: new Date(),
    };

    // Fire specific listeners
    this.listeners.get(event)?.forEach((h) => h(message));
    // Fire wildcard listeners
    this.listeners.get("*")?.forEach((h) => h(message));
  }

  private emitStatus(
    status: "connecting" | "connected" | "disconnected" | "error",
    error?: GatewayError
  ): void {
    this.statusListeners.forEach((h) => h(status, error));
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
