"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import { Sidebar } from "@/components/layout/sidebar";
import { Header } from "@/components/layout/header";
import { MessageBubble } from "@/components/chat/message-bubble";
import { ChatInput } from "@/components/chat/chat-input";
import { useSSE } from "@/hooks/use-sse";
import { Zap, ArrowDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { ChatMessage, SSEStatus } from "@/types";

// Demo messages for initial state
const welcomeMessage: ChatMessage = {
  id: "welcome",
  role: "assistant",
  content: `# Welcome to ClawPad 🐾

Your **OpenClaw Command Center** is ready. Connect to your Gateway to start streaming events.

## Quick Start

\`\`\`bash
# Set your gateway URL in settings
GATEWAY_URL=http://localhost:8000/events

# Or via Tailscale
GATEWAY_URL=http://100.x.x.x:8000/events
\`\`\`

### Features
- **Real-time SSE streaming** from your OpenClaw Gateway
- **Claude-like code blocks** with syntax highlighting
- **Interactive tool calls** — expand to see inputs/outputs
- **4 beautiful themes** — Light, Dark, Slate, and Mono
- **PWA support** — install on your iPhone via Tailscale
- **Tauri desktop app** — native performance with Rust

> Configure your Gateway URL in settings to connect.`,
  timestamp: new Date(),
  toolCalls: [
    {
      id: "demo-tool-1",
      name: "exec",
      status: "completed",
      input: { command: "openclaw gateway status" },
      output: "Gateway is running on :8000\nUptime: 3d 14h 22m\nConnections: 2",
      durationMs: 142,
    },
  ],
};

export default function Home() {
  const [messages, setMessages] = useState<ChatMessage[]>([welcomeMessage]);
  const [isStreaming, setIsStreaming] = useState(false);
  const [showScrollBtn, setShowScrollBtn] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const scrollContainerRef = useRef<HTMLDivElement>(null);

  // Gateway SSE connection (disabled until configured)
  const gatewayUrl =
    typeof window !== "undefined"
      ? localStorage.getItem("clawpad-gateway-url") || ""
      : "";

  const { status: sseStatus } = useSSE({
    url: gatewayUrl || "http://localhost:8000/events",
    autoConnect: !!gatewayUrl,
    events: ["content", "tool_call", "tool_result", "status"],
    onMessage: (msg) => {
      try {
        const data = JSON.parse(msg.data);
        if (msg.event === "content" && data.text) {
          setMessages((prev) => {
            const last = prev[prev.length - 1];
            if (last?.isStreaming) {
              return [
                ...prev.slice(0, -1),
                { ...last, content: last.content + data.text },
              ];
            }
            return [
              ...prev,
              {
                id: msg.id || crypto.randomUUID(),
                role: "assistant",
                content: data.text,
                timestamp: new Date(),
                isStreaming: true,
              },
            ];
          });
        }
      } catch {
        // Skip non-JSON messages
      }
    },
  });

  const displayStatus: SSEStatus = gatewayUrl ? sseStatus : "disconnected";

  // Auto-scroll
  const scrollToBottom = useCallback(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, []);

  useEffect(() => {
    scrollToBottom();
  }, [messages, scrollToBottom]);

  // Scroll detection
  useEffect(() => {
    const el = scrollContainerRef.current;
    if (!el) return;
    const handler = () => {
      const { scrollTop, scrollHeight, clientHeight } = el;
      setShowScrollBtn(scrollHeight - scrollTop - clientHeight > 100);
    };
    el.addEventListener("scroll", handler);
    return () => el.removeEventListener("scroll", handler);
  }, []);

  const handleSend = useCallback((content: string) => {
    const userMessage: ChatMessage = {
      id: crypto.randomUUID(),
      role: "user",
      content,
      timestamp: new Date(),
    };
    setMessages((prev) => [...prev, userMessage]);
    // TODO: Send to gateway when API is connected
  }, []);

  return (
    <div className="flex h-screen overflow-hidden bg-background">
      <Sidebar />

      <main className="flex flex-1 flex-col overflow-hidden">
        <Header sseStatus={displayStatus} sessionName="Gateway Debug" />

        {/* Messages area */}
        <div
          ref={scrollContainerRef}
          className="relative flex-1 overflow-y-auto"
        >
          <div className="mx-auto max-w-3xl space-y-6 px-4 py-6">
            {messages.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-20 text-center">
                <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-primary/10">
                  <Zap className="h-8 w-8 text-primary" />
                </div>
                <h2 className="text-xl font-semibold">No messages yet</h2>
                <p className="mt-2 max-w-sm text-sm text-muted-foreground">
                  Connect to your OpenClaw Gateway or send a message to get
                  started.
                </p>
              </div>
            ) : (
              messages.map((msg) => (
                <MessageBubble key={msg.id} message={msg} />
              ))
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Scroll to bottom FAB */}
          {showScrollBtn && (
            <Button
              variant="secondary"
              size="icon"
              onClick={scrollToBottom}
              className={cn(
                "absolute bottom-4 right-4 h-10 w-10 rounded-full shadow-lg",
                "animate-in"
              )}
            >
              <ArrowDown className="h-4 w-4" />
            </Button>
          )}
        </div>

        <ChatInput
          onSend={handleSend}
          isStreaming={isStreaming}
          onStop={() => setIsStreaming(false)}
        />
      </main>
    </div>
  );
}
