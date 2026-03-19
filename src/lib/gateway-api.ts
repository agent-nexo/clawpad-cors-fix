import type { GatewayConfig, GatewayError } from "@/types";
import { normalizeGatewayUrl } from "@/lib/utils";

// ─── Tauri interop types ──────────────────────────────────────────────

interface TauriGatewayResponse {
  status: number;
  body: string;
  headers: Record<string, string>;
}

declare global {
  interface Window {
    __TAURI__?: {
      core: {
        invoke: <T>(cmd: string, args?: Record<string, unknown>) => Promise<T>;
      };
    };
  }
}

function isTauri(): boolean {
  return typeof window !== "undefined" && window.__TAURI__ !== undefined;
}

// ─── GatewayAPI ───────────────────────────────────────────────────────

/**
 * REST client for the OpenClaw Gateway execution API.
 *
 * CORS-proof architecture:
 *   • Web  → requests go through /api/gateway/* (Next.js server proxy)
 *   • Tauri → requests go through invoke("gateway_request") (Rust reqwest)
 *
 * In both cases the browser never makes a cross-origin fetch to the gateway.
 */
export class GatewayAPI {
  private gatewayBaseUrl: string; // actual gateway origin (for proxy headers / Tauri)
  private token: string;
  private basicAuthUser: string;
  private basicAuthPassword: string;

  constructor(config: GatewayConfig) {
    // Normalize wss:// → https://, ws:// → http://
    const normalized = normalizeGatewayUrl(config.url);

    // Strip /events suffix — we rebuild paths ourselves
    const url = new URL(normalized);
    url.pathname = url.pathname.replace(/\/events\/?$/, "");
    if (url.pathname === "/events") url.pathname = "";
    this.gatewayBaseUrl = url.origin + url.pathname;

    this.token = config.token ?? "";
    this.basicAuthUser = config.basicAuthUser ?? "";
    this.basicAuthPassword = config.basicAuthPassword ?? "";
  }

  // ── Upstream URL builder (for Tauri direct & proxy forwarding) ──

  private upstreamUrl(path: string): string {
    const base = this.gatewayBaseUrl.replace(/\/+$/, "");
    const url = new URL(`${base}/${path}`);
    if (this.token) url.searchParams.set("token", this.token);
    return url.toString();
  }

  // ── Auth headers for the actual gateway ──

  private upstreamAuthHeaders(): Record<string, string> {
    const h: Record<string, string> = {};
    if (this.basicAuthUser) {
      h["Authorization"] =
        "Basic " + btoa(`${this.basicAuthUser}:${this.basicAuthPassword}`);
    }
    return h;
  }

  // ── Proxy headers (tells the Next.js proxy where to forward) ──

  private proxyHeaders(extra?: Record<string, string>): Record<string, string> {
    const h: Record<string, string> = {
      "x-gateway-url": this.gatewayBaseUrl,
      ...(extra ?? {}),
    };
    if (this.token) h["x-gateway-token"] = this.token;
    if (this.basicAuthUser) {
      h["x-gateway-basic-user"] = this.basicAuthUser;
      h["x-gateway-basic-pass"] = this.basicAuthPassword;
    }
    return h;
  }

  // ── Low-level request dispatcher ──

  private async request(
    path: string,
    method: string,
    body?: string
  ): Promise<{ status: number; body: string }> {
    if (isTauri()) {
      return this.requestViaTauri(path, method, body);
    }
    return this.requestViaProxy(path, method, body);
  }

  /** Desktop path: Rust reqwest — zero CORS. */
  private async requestViaTauri(
    path: string,
    method: string,
    body?: string
  ): Promise<{ status: number; body: string }> {
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
      ...this.upstreamAuthHeaders(),
    };

    const resp = await window.__TAURI__!.core.invoke<TauriGatewayResponse>(
      "gateway_request",
      {
        args: {
          url: this.upstreamUrl(path),
          method,
          headers,
          body: body ?? null,
          timeout_ms: 15_000,
        },
      }
    );

    return { status: resp.status, body: resp.body };
  }

  /** Web path: Next.js server proxy — no cross-origin from the browser. */
  private async requestViaProxy(
    path: string,
    method: string,
    body?: string
  ): Promise<{ status: number; body: string }> {
    const resp = await fetch(`/api/gateway/${path}`, {
      method,
      headers: this.proxyHeaders(
        body ? { "Content-Type": "application/json" } : undefined
      ),
      body,
      signal: AbortSignal.timeout(15_000),
    });

    const text = await resp.text();
    return { status: resp.status, body: text };
  }

  // ── Error classification ──

  private classifyError(
    status?: number,
    body?: string,
    nativeError?: unknown
  ): GatewayError {
    if (status === 401) {
      return {
        kind: "basic_auth_failed",
        message: "Authentication failed — check your Basic Auth credentials.",
        status,
      };
    }
    if (status === 403) {
      return {
        kind: "gateway_token_invalid",
        message: "Gateway rejected the token — verify your Gateway Token.",
        status,
      };
    }
    if (status === 502) {
      return {
        kind: "network_error",
        message:
          body ?? "Gateway unreachable — the proxy could not connect to the gateway.",
        status,
      };
    }
    if (!status || status === 0) {
      const errMsg = nativeError instanceof Error ? nativeError.message : "";
      let hint = "Cannot reach the gateway. Check the URL and your network.";

      if (errMsg.includes("Failed to fetch") || errMsg.includes("NetworkError")) {
        hint =
          "Network error — could not reach the local proxy. " +
          "Is the Next.js dev server running?";
      }

      console.error("[ClawPad:GatewayAPI]", hint, nativeError);

      return { kind: "network_error", message: hint };
    }
    return {
      kind: "unknown",
      message: body || `Unexpected error (HTTP ${status})`,
      status,
    };
  }

  // ── Public API ──

  /**
   * Send a message to the Gateway for execution.
   */
  async sendMessage(
    message: string,
    sessionId?: string
  ): Promise<{ ok: boolean; data?: unknown; error?: GatewayError }> {
    try {
      const payload: Record<string, unknown> = { message };
      if (sessionId) payload.sessionId = sessionId;

      const { status, body } = await this.request(
        "exec",
        "POST",
        JSON.stringify(payload)
      );

      if (status < 200 || status >= 300) {
        return { ok: false, error: this.classifyError(status, body) };
      }

      let data: unknown = {};
      try {
        data = JSON.parse(body);
      } catch {
        // not JSON — that's fine
      }
      return { ok: true, data };
    } catch (err) {
      return { ok: false, error: this.classifyError(0, undefined, err) };
    }
  }

  /**
   * Health check — tests proxy → Nginx → Gateway reachability.
   * Returns structured error so the UI can pinpoint what's wrong.
   */
  async healthCheck(): Promise<{
    ok: boolean;
    latencyMs: number;
    error?: GatewayError;
  }> {
    const start = performance.now();
    try {
      const { status, body } = await this.request("health", "GET");
      const latencyMs = Math.round(performance.now() - start);

      if (status < 200 || status >= 300) {
        return { ok: false, latencyMs, error: this.classifyError(status, body) };
      }
      return { ok: true, latencyMs };
    } catch (err) {
      return {
        ok: false,
        latencyMs: Math.round(performance.now() - start),
        error: this.classifyError(0, undefined, err),
      };
    }
  }
}
