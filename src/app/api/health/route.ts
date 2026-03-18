import { NextResponse } from "next/server";

export const runtime = "edge";

export function GET() {
  return NextResponse.json({
    status: "ok",
    service: "clawpad",
    version: "0.1.0",
    timestamp: new Date().toISOString(),
  });
}
