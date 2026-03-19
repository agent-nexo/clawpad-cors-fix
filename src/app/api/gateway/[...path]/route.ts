import { NextRequest, NextResponse } from "next/server";

/**
 * Server-side proxy for OpenClaw Gateway REST endpoints.
 *
 * The browser can't reach the gateway directly because of CORS,
 * so every request goes through this Next.js route instead:
 *
 *   Browser → /api/gateway/health → this route → https://gateway/health
 *   Browser → /api/gateway/exec   → this route → https://gateway/exec
 *
 * Gateway connection details are passed in custom request headers:
 *   x-gateway-url          — base URL (e.g. https://srv.tail66e5e9.ts.net)
 *   x-gateway-token        — OpenClaw gateway token
 *   x-gateway-basic-user   — Nginx basic-auth username  (optional)
 *   x-gateway-basic-pass   — Nginx basic-auth password  (optional)
 */

export const runtime = "nodejs"; // need full Node for outbound fetch

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function gatewayConfigFromHeaders(req: NextRequest) {
  const baseUrl = req.headers.get("x-gateway-url");
  const token = req.headers.get("x-gateway-token") ?? "";
  const basicUser = req.headers.get("x-gateway-basic-user") ?? "";
  const basicPass = req.headers.get("x-gateway-basic-pass") ?? "";

  if (!baseUrl) {
    return { error: "Missing x-gateway-url header" } as const;
  }

  return { baseUrl, token, basicUser, basicPass } as const;
}

function buildUpstreamHeaders(basicUser: string, basicPass: string, contentType?: string | null) {
  const headers: Record<string, string> = {};

  if (basicUser) {
    headers["Authorization"] =
      "Basic " + Buffer.from(`${basicUser}:${basicPass}`).toString("base64");
  }

  if (contentType) {
    headers["Content-Type"] = contentType;
  }

  return headers;
}

function buildUpstreamUrl(baseUrl: string, path: string, token: string): string {
  // Ensure no double slashes
  const base = baseUrl.replace(/\/+$/, "");
  const url = new URL(`${base}/${path}`);
  if (token) {
    url.searchParams.set("token", token);
  }
  return url.toString();
}

// ---------------------------------------------------------------------------
// Route handler (all methods)
// ---------------------------------------------------------------------------

async function proxyHandler(
  req: NextRequest,
  { params }: { params: Promise<{ path: string[] }> }
) {
  const config = gatewayConfigFromHeaders(req);
  if ("error" in config) {
    return NextResponse.json({ error: config.error }, { status: 400 });
  }

  const { baseUrl, token, basicUser, basicPass } = config;
  const { path } = await params;
  const gatewayPath = path.join("/");
  const upstreamUrl = buildUpstreamUrl(baseUrl, gatewayPath, token);

  try {
    const upstreamHeaders = buildUpstreamHeaders(
      basicUser,
      basicPass,
      req.headers.get("content-type")
    );

    // Forward the body for POST/PUT/PATCH
    let body: string | undefined;
    if (req.method !== "GET" && req.method !== "HEAD") {
      body = await req.text();
    }

    const upstream = await fetch(upstreamUrl, {
      method: req.method,
      headers: upstreamHeaders,
      body,
      signal: AbortSignal.timeout(15_000),
    });

    // Forward status + body back to the browser
    const responseBody = await upstream.text();
    const responseHeaders = new Headers();

    // Forward content-type from upstream
    const ct = upstream.headers.get("content-type");
    if (ct) responseHeaders.set("content-type", ct);

    return new Response(responseBody, {
      status: upstream.status,
      headers: responseHeaders,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Unknown proxy error";
    console.error(`[ClawPad:proxy] ${req.method} /${gatewayPath} → ${upstreamUrl} failed:`, msg);
    return NextResponse.json(
      { error: `Gateway unreachable: ${msg}` },
      { status: 502 }
    );
  }
}

export const GET = proxyHandler;
export const POST = proxyHandler;
export const PUT = proxyHandler;
export const DELETE = proxyHandler;
export const PATCH = proxyHandler;
