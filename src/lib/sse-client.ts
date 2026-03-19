import type {
  GatewayConfig,
  GatewayError,
  SSEMessage,
} from "@/types";
import { normalizeGatewayUrl } from "@/lib/utils";

export type SSEEventHandler = (message: SSEMessage) => void;
export type SSEStatusHandler = (
  status: "connecting" | "connected" | "disconnected" | "error",
  error?: GatewayError
) => void;

function isTauri(): boolean {
  return typeof window !== "undefined" && window.__TAURI__ !== undefined;
}

/**
 * Fetch-based SSE client for the OpenClaw Gateway.
 *
 * CORS-proof architecture:
 *   • Web   → fetch("/api/gateway/events") with config in proxy headers
 *   • Tauri → fetch the gateway directly (no CORS in Tauri webview
 *             when CSP connect-src allows it; falls back to proxy if needed)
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
    Pick<GatewayConfig, "url" | "token" | "reconnectInterval" | "maxRetries"> & {
      basicAuthUser: string;
      basicAuthPassword: string;
    }
  >;
  private retryCount = 0;
  private retryTimer: ReturnType<typeof setTimeout> | null = null;
  private lastEventId: string | null = null;
  private listeners: Map<string, Set<SSEEventHandler>> = new Map();
  private statusListeners: Set<SSEStatusHandler> = new Set();
  private _isConnected = false;
  private _lastError: GatewayError | null = null;

  constructor(config: GatewayConfig) {
    // Normalize wss:// → https://, ws:// → http://
    const normalizedUrl = normalizeGatewayUrl(config.url);

    this.config = {
      url: normalizedUrl,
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

  // ── Public API ──────────────────────────────────────────────────────

  /** Register a handler for a specific SSE event type. Use "*" for all. */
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
  async connect(): Promise<void> {
    this.disconnect();
    this.emitStatus("connecting");

    const controller = new AbortController();
    this.abortController = controller;

    try {
      const { url, headers } = this.buildFetchArgs();

      const response = await fetch(url, {
        headers,
        signal: controller.signal,
        credentials: "omit",
      });

      if (!response.ok) {
        const body = await response.text().catch(() => "");
        const error = this.classifyError(response.status, body);
        this._lastError = error;
        this._isConnected = false;
        this.emitStatus("error", error);

        // Don't retry on auth errors — user needs to fix credentials
        if (
          error.kind === "basic_auth_failed" ||
          error.kind === "gateway_token_invalid"
        ) {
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
        if (done || controller.signal.aborted) break;

        buffer += decoder.decode(value, { stream: true });

        const lines = buffer.split("\n");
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
      if (err instanceof DOMException && err.name === "AbortError") return;

      const error = this.classifyError(0, undefined, err);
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

  // ── URL & header builders ───────────────────────────────────────────

  /**
   * Build the fetch URL and headers, choosing the right path based on
   * whether we're in Tauri (direct) or web (proxy).
   */
  private buildFetchArgs(): { url: string; headers: Record<string, string> } {
    if (isTauri()) {
      return this.buildDirectArgs();
    }
    return this.buildProxyArgs();
  }

  /** Tauri: fetch the gateway directly (Rust webview, no CORS). */
  private buildDirectArgs() {
    const parsed = new URL(this.config.url);
    // Ensure path ends with /events
    if (!parsed.pathname.endsWith("/events")) {
      parsed.pathname = parsed.pathname.replace(/\/+$/, "") + "/events";
    }
    if (this.config.token) parsed.searchParams.set("token", this.config.token);
    if (this.lastEventId) parsed.searchParams.set("lastEventId", this.lastEventId);

    const headers: Record<string, string> = {
      Accept: "text/event-stream",
      "Cache-Control": "no-cache",
    };
    if (this.config.basicAuthUser) {
      headers["Authorization"] =
        "Basic " +
        btoa(`${this.config.basicAuthUser}:${this.config.basicAuthPassword}`);
    }
    if (this.lastEventId) {
      headers["Last-Event-ID"] = this.lastEventId;
    }

    return { url: parsed.toString(), headers };
  }

  /** Web: fetch our own /api/gateway/events proxy route. */
  private buildProxyArgs() {
    // Derive the gateway base URL (without /events) for the proxy header
    const parsed = new URL(this.config.url);
    parsed.pathname = parsed.pathname.replace(/\/events\/?$/, "");
    if (parsed.pathname === "/events") parsed.pathname = "";
    const gatewayBase = parsed.origin + parsed.pathname;

    const headers: Record<string, string> = {
      Accept: "text/event-stream",
      "Cache-Control": "no-cache",
      "x-gateway-url": gatewayBase,
    };

    if (this.config.token) {
      headers["x-gateway-token"] = this.config.token;
    }
    if (this.config.basicAuthUser) {
      headers["x-gateway-basic-user"] = this.config.basicAuthUser;
      headers["x-gateway-basic-pass"] = this.config.basicAuthPassword;
    }
    if (this.lastEventId) {
      headers["Last-Event-ID"] = this.lastEventId;
    }

    return { url: "/api/gateway/events", headers };
  }

  // ── Error classification ────────────────────────────────────────────

  private classifyError(
    status?: number,
    body?: string,
    nativeError?: unknown
  ): GatewayError {
    if (status === 401) {
      return {
        kind: "basic_auth_failed",
        message: "Nginx Basic Auth failed — check your username and password.",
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
    if (status === 502) {
      return {
        kind: "network_error",
        message:
          body ?? "Gateway unreachable — the proxy could not connect upstream.",
        status,
      };
    }
    if (!status || status === 0) {
      const errMsg = nativeError instanceof Error ? nativeError.message : "";
      let hint =
        "Network error — cannot reach the gateway. Check the URL and your connection.";

      if (errMsg.includes("Failed to fetch")) {
        hint =
          "Failed to fetch — the local proxy may be down, or the URL is incorrect.";
      }

      console.error("[ClawPad:SSEClient]", hint, nativeError);
      return { kind: "network_error", message: hint };
    }
    return {
      kind: "unknown",
      message: body || `Unexpected error (HTTP ${status})`,
      status,
    };
  }

  // ── Internal ────────────────────────────────────────────────────────

  private handleEvent(event: string, data: string, id?: string): void {
    const message: SSEMessage = { id, event, data, timestamp: new Date() };
    this.listeners.get(event)?.forEach((h) => h(message));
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
    this.retryTimer = setTimeout(() => this.connect(), delay);
  }
}
