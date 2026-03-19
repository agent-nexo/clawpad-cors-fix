import type { GatewayConfig, GatewayError } from "@/types";

/**
 * REST client for the OpenClaw Gateway execution API.
 *
 * Handles the same double-auth as the SSE client:
 *   Traefik (443) → Nginx (8080, Basic Auth) → Gateway (18789, Token Auth)
 */
export class GatewayAPI {
  private baseUrl: string;
  private token: string;
  private basicAuthUser: string;
  private basicAuthPassword: string;

  constructor(config: GatewayConfig) {
    // Derive base URL from the SSE events URL
    // e.g., https://host/events → https://host
    const url = new URL(config.url);
    url.pathname = url.pathname.replace(/\/events\/?$/, "");
    if (url.pathname === "/events") url.pathname = "";
    this.baseUrl = url.origin + url.pathname;

    this.token = config.token ?? "";
    this.basicAuthUser = config.basicAuthUser ?? "";
    this.basicAuthPassword = config.basicAuthPassword ?? "";
  }

  private buildHeaders(): Record<string, string> {
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
    };

    if (this.basicAuthUser) {
      const credentials = btoa(
        `${this.basicAuthUser}:${this.basicAuthPassword}`
      );
      headers["Authorization"] = `Basic ${credentials}`;
    }

    return headers;
  }

  private classifyError(status?: number, body?: string): GatewayError {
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
    if (!status || status === 0) {
      return {
        kind: "network_error",
        message: "Cannot reach the gateway. Check the URL and your network.",
      };
    }
    return {
      kind: "unknown",
      message: body || `Unexpected error (HTTP ${status})`,
      status,
    };
  }

  /**
   * Send a message to the Gateway for execution.
   * This triggers the agent to process the message.
   */
  async sendMessage(
    message: string,
    sessionId?: string
  ): Promise<{ ok: boolean; data?: unknown; error?: GatewayError }> {
    try {
      const url = new URL(`${this.baseUrl}/exec`);
      if (this.token) {
        url.searchParams.set("token", this.token);
      }

      const body: Record<string, unknown> = {
        message,
      };
      if (sessionId) {
        body.sessionId = sessionId;
      }

      const response = await fetch(url.toString(), {
        method: "POST",
        headers: this.buildHeaders(),
        body: JSON.stringify(body),
        credentials: "omit",
      });

      if (!response.ok) {
        const text = await response.text().catch(() => "");
        return { ok: false, error: this.classifyError(response.status, text) };
      }

      const data = await response.json().catch(() => ({}));
      return { ok: true, data };
    } catch {
      return { ok: false, error: this.classifyError(0) };
    }
  }

  /**
   * Health check — tests both Nginx auth and gateway reachability.
   * Returns structured error so the UI can tell the user exactly what's wrong.
   */
  async healthCheck(): Promise<{
    ok: boolean;
    latencyMs: number;
    error?: GatewayError;
  }> {
    const start = performance.now();
    try {
      const url = new URL(`${this.baseUrl}/health`);
      if (this.token) {
        url.searchParams.set("token", this.token);
      }

      const response = await fetch(url.toString(), {
        headers: this.buildHeaders(),
        signal: AbortSignal.timeout(8000),
        credentials: "omit",
      });

      const latencyMs = Math.round(performance.now() - start);

      if (!response.ok) {
        const text = await response.text().catch(() => "");
        return {
          ok: false,
          latencyMs,
          error: this.classifyError(response.status, text),
        };
      }

      return { ok: true, latencyMs };
    } catch {
      return {
        ok: false,
        latencyMs: Math.round(performance.now() - start),
        error: this.classifyError(0),
      };
    }
  }
}
