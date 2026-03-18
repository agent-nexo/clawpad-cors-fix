import { NextResponse } from "next/server";
import fs from "fs/promises";
import path from "path";

const SESSIONS_DIR = "/data/workspace/sessions";

function sessionPath(id: string) {
  const safe = id.replace(/[^a-zA-Z0-9-]/g, "");
  return path.join(SESSIONS_DIR, `${safe}.json`);
}

// POST /api/sessions/:id/messages — append message to session
export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const filePath = sessionPath(id);

  try {
    const raw = await fs.readFile(filePath, "utf-8");
    const session = JSON.parse(raw);
    const message = await request.json();

    session.messages = session.messages || [];
    session.messages.push(message);
    session.lastActivity = new Date().toISOString();

    await fs.writeFile(filePath, JSON.stringify(session, null, 2));
    return NextResponse.json({ ok: true, count: session.messages.length });
  } catch {
    return NextResponse.json(
      { error: "Session not found" },
      { status: 404 }
    );
  }
}
