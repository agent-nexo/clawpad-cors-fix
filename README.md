<p align="center">
  <h1 align="center">🐾 ClawPad</h1>
  <p align="center">
    <strong>The ultimate open-source command center for OpenClaw operators.</strong>
    <br />
    Built for speed with <b>Rust</b> and <b>Next.js</b>.
  </p>
  <p align="center">
    <a href="#quickstart">Quickstart</a> •
    <a href="#features">Features</a> •
    <a href="#architecture">Architecture</a> •
    <a href="#development">Development</a> •
    <a href="LICENSE">License</a>
  </p>
</p>

---

## Vision

ClawPad is the cockpit for anyone running [OpenClaw](https://github.com/nichochar/openclaw) agents. Whether you're monitoring a single agent on your laptop or orchestrating a fleet across Tailscale — ClawPad gives you a real-time, beautiful interface to watch it all happen.

**One dashboard. Every agent. Every tool call. Every event.**

It ships as:

- 🌐 **Web App** — Next.js 15 with App Router and Turbopack
- 🖥️ **Desktop App** — Native via Tauri v2 (Rust backend, ~5MB binary)
- 📱 **Mobile PWA** — Install on iPhone/Android, access over Tailscale

## Quickstart

```bash
# Clone
git clone https://github.com/agent-nexo/clawpad.git
cd clawpad

# Install dependencies
npm install

# Start dev server (Turbopack)
npm run dev

# Open http://localhost:3000
```

### Desktop (Tauri)

```bash
# Prerequisites: Rust toolchain (https://rustup.rs)
cargo install tauri-cli --version "^2.0"

# Dev mode with hot reload
npm run tauri:dev

# Production build
npm run tauri:build
```

### Mobile (PWA)

1. Deploy ClawPad to your server (or run locally)
2. Access via Tailscale IP on your phone: `http://100.x.x.x:3000`
3. Tap **Share → Add to Home Screen** (iOS) or **Install** (Android)
4. Full offline support with service worker caching

## Features

### 🔴 Real-Time SSE Streaming
Connect to your OpenClaw Gateway's Server-Sent Events endpoint. Watch tool calls execute, content stream in, and session events flow — all in real-time with automatic reconnection and exponential backoff.

```tsx
import { useSSE } from "@/hooks/use-sse";

const { status, messages, lastMessage } = useSSE({
  url: "http://your-gateway:8000/events",
  token: "your-token",
  events: ["content", "tool_call", "tool_result"],
});
```

### 🎨 4 Beautiful Themes
Switch instantly between **Light**, **Dark**, **Slate**, and **Mono** themes. CSS variable-based with smooth transitions — no flash, no jank.

| Theme | Vibe |
|-------|------|
| ☀️ Light | Clean, bright, daytime |
| 🌙 Dark | Classic dark mode |
| 🌊 Slate | Deep blue, focused |
| ⚫ Mono | Pure monochrome, zero distractions |

### 💬 Claude-Like Chat UI
- **Syntax-highlighted code blocks** with one-click copy, language labels, and line numbers
- **Rich markdown rendering** with GFM tables, blockquotes, lists, and inline code
- **Interactive tool call cards** — expand to inspect inputs, outputs, errors, and timing
- **Streaming indicators** — see content arrive token-by-token

### 🦀 Native Desktop via Tauri v2
Rust-powered backend with access to system APIs:
- **System tray** integration with status indicator
- **Gateway ping** command from Rust → instant connectivity checks
- **Clipboard, notifications, shell** — full native plugin suite
- **~5MB** binary size, minimal resource usage

### 📱 Full PWA Support
- Comprehensive web manifest with all icon sizes
- Service worker with network-first caching strategy
- Offline fallback for the app shell
- Push notification placeholders ready for gateway alerts
- Background sync for queued messages

## Architecture

```
clawpad/
├── src/
│   ├── app/                    # Next.js App Router
│   │   ├── layout.tsx          # Root layout + PWA meta
│   │   ├── page.tsx            # Main chat interface
│   │   ├── globals.css         # Theme system (4 themes)
│   │   └── api/health/         # Health check endpoint
│   ├── components/
│   │   ├── chat/               # Message bubbles, code blocks, markdown, tool calls
│   │   ├── layout/             # Sidebar, header with SSE status
│   │   ├── theme/              # Theme provider + switcher
│   │   └── ui/                 # Shadcn/UI base components
│   ├── hooks/
│   │   └── use-sse.ts          # SSE React hook with reconnection
│   ├── lib/
│   │   ├── utils.ts            # cn(), formatTime, debounce
│   │   ├── themes.ts           # Theme definitions + persistence
│   │   └── sse-client.ts       # Core SSE client class
│   └── types/
│       └── index.ts            # TypeScript types for everything
├── src-tauri/
│   ├── src/
│   │   ├── main.rs             # Tauri entry point
│   │   └── lib.rs              # Rust commands (system info, gateway ping)
│   ├── Cargo.toml              # Rust dependencies
│   └── tauri.conf.json         # Tauri v2 configuration
├── public/
│   ├── manifest.json           # PWA manifest
│   ├── sw.js                   # Service worker
│   └── icons/                  # PWA + Apple icons
└── package.json
```

### Tech Stack

| Layer | Technology |
|-------|-----------|
| Framework | Next.js 15 (App Router, Turbopack) |
| UI | Tailwind CSS + Shadcn/UI + Lucide Icons |
| State | React hooks + Zustand (ready) |
| Streaming | Custom SSE client with exponential backoff |
| Desktop | Tauri v2 (Rust) |
| Mobile | PWA (manifest + service worker) |
| Code Highlighting | react-syntax-highlighter (Prism) |
| Markdown | react-markdown + remark-gfm |

## Configuration

### Gateway Connection

Set your OpenClaw Gateway URL in the app settings, or via localStorage:

```js
localStorage.setItem("clawpad-gateway-url", "http://100.x.x.x:8000/events");
```

The SSE hook supports token authentication:

```tsx
useSSE({
  url: "http://gateway:8000/events",
  token: process.env.NEXT_PUBLIC_GATEWAY_TOKEN,
});
```

### Environment Variables

| Variable | Description |
|----------|------------|
| `NEXT_PUBLIC_GATEWAY_URL` | Default Gateway SSE endpoint |
| `NEXT_PUBLIC_GATEWAY_TOKEN` | Auth token for the Gateway |
| `TAURI_ENV_PLATFORM` | Auto-set by Tauri during builds |

## Development

```bash
# Install
npm install

# Dev (web)
npm run dev

# Dev (desktop)
npm run tauri:dev

# Build (web → static export)
npm run build

# Build (desktop → native binary)
npm run tauri:build

# Lint
npm run lint

# Format
npm run format
```

## Roadmap

- [ ] Session management (create, list, switch, delete)
- [ ] Gateway settings panel with connection testing
- [ ] Multi-agent monitoring (split view)
- [ ] File upload via chat input
- [ ] Voice input/output integration
- [ ] Plugin system for custom tool renderers
- [ ] Mobile-optimized responsive layout
- [ ] Keyboard shortcuts (Cmd+K, Cmd+N, etc.)
- [ ] Export sessions to Markdown/JSON
- [ ] Electron build target (optional)

## Contributing

ClawPad is open source and contributions are welcome.

1. Fork the repo
2. Create your feature branch (`git checkout -b feat/amazing-feature`)
3. Commit your changes (`git commit -m 'Add amazing feature'`)
4. Push to the branch (`git push origin feat/amazing-feature`)
5. Open a Pull Request

## License

MIT — see [LICENSE](LICENSE) for details.

---

<p align="center">
  <sub>Built with 🐾 by the OpenClaw community</sub>
</p>
