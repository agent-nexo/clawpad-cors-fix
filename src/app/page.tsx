"use client";

import React, { useState, useRef, useEffect, useCallback } from "react";
import { Sidebar } from "@/components/layout/sidebar";
import { Header } from "@/components/layout/header";
import { MessageBubble } from "@/components/chat/message-bubble";
import { ChatInput } from "@/components/chat/chat-input";
import { useSSE } from "@/hooks/use-sse";
import { Zap, ArrowDown, MessageSquarePlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useSessionStore } from "@/stores/session-store";
import type { ChatMessage, SSEStatus } from "@/types";

export default function Home() {
  const [isStreaming, setIsStreaming] = useState(false);
  const [showScrollBtn, setShowScrollBtn] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const scrollContainerRef = useRef<HTMLDivElement>(null);

  const {
    activeSessionId,
    sessions,
    gatewayUrl,
    gatewayToken,
    loadSettings,
    createSession,
    switchSession,
    addMessage,
    updateLastMessage,
  } = useSessionStore();

  const activeSession = sessions.find((s) => s.id === activeSessionId);
  const messages = React.useMemo(
    () => activeSession?.messages || [],
    [activeSession?.messages]
  );

  // Load settings from localStorage on mount
  useEffect(() => {
    loadSettings();
  }, [loadSettings]);

  // Gateway SSE connection
  const { status: sseStatus } = useSSE({
    url: gatewayUrl || "http://localhost:8000/events",
    token: gatewayToken || undefined,
    autoConnect: !!gatewayUrl,
    events: ["content", "tool_call", "tool_result", "status"],
    onMessage: (msg) => {
      try {
        const data = JSON.parse(msg.data);
        if (msg.event === "content" && data.text) {
          const last = messages[messages.length - 1];
          if (last?.isStreaming) {
            updateLastMessage((m) => ({
              ...m,
              content: m.content + data.text,
            }));
          } else {
            addMessage({
              id: msg.id || crypto.randomUUID(),
              role: "assistant",
              content: data.text,
              timestamp: new Date(),
              isStreaming: true,
            });
          }
        }
      } catch {
        // Skip non-JSON messages
      }
    },
  });

  const displayStatus: SSEStatus = gatewayUrl ? sseStatus : "disconnected";

  // Auto-scroll on new messages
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

  const handleSend = useCallback(
    async (content: string) => {
      // Auto-create session if none active
      let sessionId = activeSessionId;
      if (!sessionId) {
        const session = await createSession();
        sessionId = session.id;
        await switchSession(sessionId);
      }

      const userMessage: ChatMessage = {
        id: crypto.randomUUID(),
        role: "user",
        content,
        timestamp: new Date(),
      };
      await addMessage(userMessage);
      // TODO: Send to gateway when API is connected
    },
    [activeSessionId, createSession, switchSession, addMessage]
  );

  const handleCreateSession = useCallback(async () => {
    const session = await createSession();
    await switchSession(session.id);
  }, [createSession, switchSession]);

  return (
    <div className="flex h-screen overflow-hidden bg-background">
      <Sidebar />

      <main className="flex flex-1 flex-col overflow-hidden">
        <Header
          sseStatus={displayStatus}
          sessionName={activeSession?.name || "ClawPad"}
        />

        {/* Messages area */}
        <div
          ref={scrollContainerRef}
          className="relative flex-1 overflow-y-auto"
        >
          <div className="mx-auto max-w-3xl space-y-6 px-4 py-6">
            {!activeSessionId ? (
              /* Empty state — no session selected */
              <div className="flex flex-col items-center justify-center py-24 text-center">
                <div className="mb-6 flex h-20 w-20 items-center justify-center rounded-3xl bg-primary/10 float-animation">
                  <Zap className="h-10 w-10 text-primary" />
                </div>
                <h2 className="text-2xl font-semibold tracking-tight">
                  Welcome to ClawPad
                </h2>
                <p className="mt-2 max-w-md text-sm leading-relaxed text-muted-foreground">
                  Your OpenClaw Command Center. Create a session to start
                  streaming events from your Gateway, or type a message below.
                </p>
                <Button
                  onClick={handleCreateSession}
                  className="mt-6 gap-2"
                  size="lg"
                >
                  <MessageSquarePlus className="h-5 w-5" />
                  New Session
                </Button>
              </div>
            ) : messages.length === 0 ? (
              /* Session exists but no messages */
              <div className="flex flex-col items-center justify-center py-20 text-center">
                <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-primary/10">
                  <Zap className="h-8 w-8 text-primary" />
                </div>
                <h2 className="text-xl font-semibold">
                  {activeSession?.name}
                </h2>
                <p className="mt-2 max-w-sm text-sm text-muted-foreground">
                  Send a message or connect to your Gateway to start streaming.
                </p>
              </div>
            ) : (
              /* Messages */
              messages.map((msg, i) => (
                <div
                  key={msg.id}
                  className="message-enter"
                  style={{ animationDelay: `${Math.min(i * 30, 300)}ms` }}
                >
                  <MessageBubble message={msg} />
                </div>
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
