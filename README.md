# 🐾 ClawPad

**The open-source command center for [OpenClaw](https://github.com/openclaw/openclaw) operators.**

Built by [EBSY](https://github.com/EBSY-LATAM) & [Carlos Adames](https://github.com/adamescarlos).

![Next.js](https://img.shields.io/badge/Next.js-15-black?logo=next.js)
![Tauri](https://img.shields.io/badge/Tauri-2-blue?logo=tauri)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178c6?logo=typescript)
![License](https://img.shields.io/badge/License-MIT-green)

---

## What is ClawPad?

ClawPad is a real-time dashboard and chat interface for [OpenClaw](https://github.com/openclaw/openclaw) — the AI agent orchestration platform. It streams Server-Sent Events from your OpenClaw Gateway and presents them in a clean, Claude-inspired UI.

### Features

- **Session Management** — Create, rename, switch, and delete sessions with full message persistence
- **Real-time SSE Streaming** — Connect to your OpenClaw Gateway for live event feeds
- **Settings Panel** — Configure Gateway URL and Token, persisted in localStorage
- **Claude-like UI** — Rich markdown, syntax-highlighted code blocks, interactive tool-call cards
- **4 Themes** — Light, Dark, Slate, and Mono
- **PWA Support** — Install on mobile via Tailscale for on-the-go monitoring
- **Tauri Desktop** — Native app with Rust backend (coming soon)
- **Bun-first** — Fast installs and dev server with Bun

---

## Quick Start

### Prerequisites

- [Bun](https://bun.sh/) (recommended) or Node.js 18+
- An [OpenClaw](https://github.com/openclaw/openclaw) Gateway running somewhere

### Install & Run

```bash
# Clone
git clone https://github.com/agent-nexo/clawpad.git
cd clawpad

# Install dependencies (Bun recommended)
bun install

# Start dev server
bun dev
```

Open [http://localhost:3000](http://localhost:3000) — click the ⚙️ Settings icon to configure your Gateway URL.

### Using npm/yarn

```bash
npm install && npm run dev
# or
yarn install && yarn dev
```

---

## Session Persistence

Sessions are stored as JSON files in `/data/workspace/sessions/` (configurable). Each session contains the full message history and metadata. When you switch sessions, messages load instantly from the API.

### API Routes

| Method | Route | Description |
|--------|-------|-------------|
| `GET` | `/api/sessions` | List all sessions |
| `POST` | `/api/sessions` | Create new session |
| `GET` | `/api/sessions/:id` | Get session with messages |
| `PUT` | `/api/sessions/:id` | Rename session |
| `DELETE` | `/api/sessions/:id` | Delete session |
| `POST` | `/api/sessions/:id/messages` | Append message |

---

## Project Structure

```
src/
├── app/
│   ├── api/sessions/       # Session persistence API routes
│   ├── globals.css          # Theme definitions & animations
│   ├── layout.tsx           # Root layout with ThemeProvider
│   └── page.tsx             # Main chat interface
├── components/
│   ├── chat/                # MessageBubble, ChatInput, CodeBlock, ToolCallCard
│   ├── layout/              # Sidebar, Header, SettingsModal
│   └── theme/               # ThemeProvider, ThemeSwitcher
├── hooks/
│   └── use-sse.ts           # SSE connection hook
├── lib/
│   ├── sse-client.ts        # Robust SSE client with reconnection
│   ├── themes.ts            # Theme definitions
│   └── utils.ts             # Utilities
├── stores/
│   └── session-store.ts     # Zustand session & settings state
└── types/
    └── index.ts             # TypeScript types
```

---

## Configuration

Click the **⚙️ Settings** button in the sidebar to configure:

| Setting | Description | Example |
|---------|-------------|---------|
| Gateway URL | SSE endpoint of your OpenClaw Gateway | `http://100.x.x.x:8000/events` |
| Gateway Token | Authentication token (optional) | `your-token-here` |

Settings persist in `localStorage` across browser sessions.

---

## Themes

| Theme | Description |
|-------|-------------|
| ☀️ Light | Clean and bright for daytime |
| 🌙 Dark | Easy on the eyes for late nights |
| 🌊 Slate | Deep blue tones for focused work |
| ⚫ Mono | Pure monochrome, zero distractions |

---

## Tech Stack

- **Framework:** [Next.js 15](https://nextjs.org/) (App Router)
- **Language:** [TypeScript 5](https://www.typescriptlang.org/)
- **Styling:** [Tailwind CSS 3](https://tailwindcss.com/)
- **State:** [Zustand 5](https://zustand.docs.pmnd.rs/)
- **Desktop:** [Tauri 2](https://tauri.app/) (Rust)
- **Runtime:** [Bun](https://bun.sh/) (recommended)
- **Icons:** [Lucide](https://lucide.dev/)
- **Markdown:** react-markdown + remark-gfm

---

## Roadmap

- [x] Phase 1 — Boilerplate, themes, SSE client, chat UI
- [x] Phase 2 — Session persistence, settings modal, sidebar management
- [ ] Phase 3 — Gateway integration, real-time tool monitoring
- [ ] Phase 4 — Tauri desktop builds, mobile PWA polish
- [ ] Phase 5 — Multi-agent dashboard, analytics

---

## License

[MIT](./LICENSE)

---

Built with 🐾 by **EBSY** & **Carlos Adames**
