import { NextResponse } from "next/server";
import fs from "fs/promises";
import path from "path";
import crypto from "crypto";

const SESSIONS_DIR = "/data/workspace/sessions";

async function ensureDir() {
  await fs.mkdir(SESSIONS_DIR, { recursive: true });
}

// GET /api/sessions — list all sessions (metadata only)
export async function GET() {
  await ensureDir();

  try {
    const files = await fs.readdir(SESSIONS_DIR);
    const jsonFiles = files.filter((f) => f.endsWith(".json"));

    const sessions = await Promise.all(
      jsonFiles.map(async (file) => {
        try {
          const raw = await fs.readFile(path.join(SESSIONS_DIR, file), "utf-8");
          const data = JSON.parse(raw);
          // Return metadata without messages array
          return {
            id: data.id,
            name: data.name,
            createdAt: data.createdAt,
            lastActivity: data.lastActivity,
            messageCount: data.messages?.length || 0,
          };
        } catch {
          return null;
        }
      })
    );

    const valid = sessions
      .filter(Boolean)
      .sort(
        (a, b) =>
          new Date(b!.lastActivity).getTime() -
          new Date(a!.lastActivity).getTime()
      );

    return NextResponse.json(valid);
  } catch {
    return NextResponse.json([], { status: 200 });
  }
}

// POST /api/sessions — create new session
export async function POST(request: Request) {
  await ensureDir();

  const body = await request.json();
  const id = crypto.randomUUID();
  const now = new Date().toISOString();

  const session = {
    id,
    name: body.name || `Session ${id.slice(0, 8)}`,
    createdAt: now,
    lastActivity: now,
    messages: [],
  };

  await fs.writeFile(
    path.join(SESSIONS_DIR, `${id}.json`),
    JSON.stringify(session, null, 2)
  );

  return NextResponse.json(
    {
      id: session.id,
      name: session.name,
      createdAt: session.createdAt,
      lastActivity: session.lastActivity,
      messageCount: 0,
    },
    { status: 201 }
  );
}
