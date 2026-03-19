import { NextRequest } from "next/server";

/**
 * Server-side SSE proxy for the OpenClaw Gateway event stream.
 *
 * Opens a long-lived fetch() to the gateway's /events endpoint server-side
 * and pipes each SSE frame back to the browser. Because this runs on the
 * Next.js server there are no CORS or preflight issues.
 *
 * Connection details come from request headers (same as the REST proxy):
 *   x-gateway-url          — base URL
 *   x-gateway-token        — gateway token
 *   x-gateway-basic-user   — Nginx basic-auth username  (optional)
 *   x-gateway-basic-pass   — Nginx basic-auth password  (optional)
 *   last-event-id          — forwarded for stream resumption
 */

export const runtime = "nodejs";

// Keep the connection alive — Next.js defaults to 25 s function timeout
export const maxDuration = 300; // 5 minutes (Vercel Pro / self-hosted)

export async function GET(req: NextRequest) {
  const baseUrl = req.headers.get("x-gateway-url");
  const token = req.headers.get("x-gateway-token") ?? "";
  const basicUser = req.headers.get("x-gateway-basic-user") ?? "";
  const basicPass = req.headers.get("x-gateway-basic-pass") ?? "";
  const lastEventId = req.headers.get("last-event-id") ?? "";

  if (!baseUrl) {
    return new Response("Missing x-gateway-url header", { status: 400 });
  }

  // Build upstream URL
  const base = baseUrl.replace(/\/+$/, "");
  const url = new URL(`${base}/events`);
  if (token) url.searchParams.set("token", token);
  if (lastEventId) url.searchParams.set("lastEventId", lastEventId);

  // Build upstream headers
  const upstreamHeaders: Record<string, string> = {
    Accept: "text/event-stream",
    "Cache-Control": "no-cache",
  };
  if (basicUser) {
    upstreamHeaders["Authorization"] =
      "Basic " + Buffer.from(`${basicUser}:${basicPass}`).toString("base64");
  }
  if (lastEventId) {
    upstreamHeaders["Last-Event-ID"] = lastEventId;
  }

  try {
    const upstream = await fetch(url.toString(), {
      headers: upstreamHeaders,
      // No timeout — SSE is long-lived
    });

    if (!upstream.ok) {
      const body = await upstream.text().catch(() => "");
      return new Response(body || `Gateway returned ${upstream.status}`, {
        status: upstream.status,
      });
    }

    if (!upstream.body) {
      return new Response("Gateway returned no body", { status: 502 });
    }

    // Pipe the upstream ReadableStream straight to the client.
    // We use TransformStream so we can detect client disconnects cleanly.
    const { readable, writable } = new TransformStream();

    // Pipe in the background — when the client disconnects the writable
    // side errors and the upstream reader is released.
    upstream.body.pipeTo(writable).catch(() => {
      // Client disconnected — that's fine
    });

    return new Response(readable, {
      status: 200,
      headers: {
        "Content-Type": "text/event-stream",
        "Cache-Control": "no-cache, no-transform",
        Connection: "keep-alive",
        "X-Accel-Buffering": "no", // tell Nginx not to buffer
      },
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Unknown error";
    console.error("[ClawPad:sse-proxy] upstream connect failed:", msg);
    return new Response(`Gateway unreachable: ${msg}`, { status: 502 });
  }
}
