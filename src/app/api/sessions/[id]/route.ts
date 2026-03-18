import { NextResponse } from "next/server";
import fs from "fs/promises";
import path from "path";

const SESSIONS_DIR = "/data/workspace/sessions";

function sessionPath(id: string) {
  // Sanitize id to prevent directory traversal
  const safe = id.replace(/[^a-zA-Z0-9-]/g, "");
  return path.join(SESSIONS_DIR, `${safe}.json`);
}

// GET /api/sessions/:id — get session with full messages
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  try {
    const raw = await fs.readFile(sessionPath(id), "utf-8");
    return NextResponse.json(JSON.parse(raw));
  } catch {
    return NextResponse.json({ error: "Session not found" }, { status: 404 });
  }
}

// PUT /api/sessions/:id — update session (rename, etc.)
export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const filePath = sessionPath(id);
  try {
    const raw = await fs.readFile(filePath, "utf-8");
    const session = JSON.parse(raw);
    const body = await request.json();

    if (body.name) session.name = body.name;
    session.lastActivity = new Date().toISOString();

    await fs.writeFile(filePath, JSON.stringify(session, null, 2));
    return NextResponse.json({
      id: session.id,
      name: session.name,
      createdAt: session.createdAt,
      lastActivity: session.lastActivity,
      messageCount: session.messages?.length || 0,
    });
  } catch {
    return NextResponse.json({ error: "Session not found" }, { status: 404 });
  }
}

// DELETE /api/sessions/:id
export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  try {
    await fs.unlink(sessionPath(id));
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ ok: true }); // Idempotent
  }
}
