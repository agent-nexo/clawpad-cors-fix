"use client";

import React, { useState, useRef, useEffect, useCallback, useMemo } from "react";
import { Sidebar } from "@/components/layout/sidebar";
import { Header } from "@/components/layout/header";
import { MessageBubble } from "@/components/chat/message-bubble";
import { ChatInput } from "@/components/chat/chat-input";
import { useSSE } from "@/hooks/use-sse";
import { GatewayAPI } from "@/lib/gateway-api";
import {
  Zap,
  ArrowDown,
  MessageSquarePlus,
  AlertTriangle,
  Shield,
  Key,
  WifiOff,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useSessionStore } from "@/stores/session-store";
import type { ChatMessage, GatewayError, SSEStatus } from "@/types";

export default function Home() {
  const [isStreaming, setIsStreaming] = useState(false);
  const [showScrollBtn, setShowScrollBtn] = useState(false);
  const [sendError, setSendError] = useState<GatewayError | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const scrollContainerRef = useRef<HTMLDivElement>(null);

  const {
    activeSessionId,
    sessions,
    gatewayUrl,
    gatewayToken,
    basicAuthUser,
    basicAuthPassword,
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

  // Memoize the Gateway API client
  const gatewayApi = useMemo(() => {
    if (!gatewayUrl) return null;
    return new GatewayAPI({
      url: gatewayUrl,
      token: gatewayToken || undefined,
      basicAuthUser: basicAuthUser || undefined,
      basicAuthPassword: basicAuthPassword || undefined,
    });
  }, [gatewayUrl, gatewayToken, basicAuthUser, basicAuthPassword]);

  // Load settings from localStorage on mount
  useEffect(() => {
    loadSettings();
  }, [loadSettings]);

  // Gateway SSE connection with dual auth
  const { status: sseStatus, lastError } = useSSE({
    url: gatewayUrl || "http://localhost:8000/events",
    token: gatewayToken || undefined,
    basicAuthUser: basicAuthUser || undefined,
    basicAuthPassword: basicAuthPassword || undefined,
    autoConnect: !!gatewayUrl,
    events: ["content", "tool_call", "tool_result", "status", "stream_start", "stream_end"],
    onMessage: (msg) => {
      try {
        const data = JSON.parse(msg.data);

        if (msg.event === "stream_start") {
          setIsStreaming(true);
          return;
        }

        if (msg.event === "stream_end") {
          setIsStreaming(false);
          // Mark the last assistant message as no longer streaming
          updateLastMessage((m) => ({ ...m, isStreaming: false }));
          return;
        }

        if (msg.event === "content" && data.text) {
          const currentSession = useSessionStore.getState().getActiveSession();
          const msgs = currentSession?.messages || [];
          const last = msgs[msgs.length - 1];

          if (last?.role === "assistant" && last?.isStreaming) {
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
            setIsStreaming(true);
          }
        }

        if (msg.event === "tool_call" && data.name) {
          // Update the current assistant message with tool call info
          updateLastMessage((m) => ({
            ...m,
            toolCalls: [
              ...(m.toolCalls || []),
              {
                id: data.id || crypto.randomUUID(),
                name: data.name,
                status: "running",
                input: data.input,
              },
            ],
          }));
        }

        if (msg.event === "tool_result" && data.id) {
          updateLastMessage((m) => ({
            ...m,
            toolCalls: m.toolCalls?.map((tc) =>
              tc.id === data.id
                ? {
                    ...tc,
                    status: data.error ? "error" : "completed",
                    output: data.output,
                    error: data.error,
                  }
                : tc
            ),
          }));
        }
      } catch {
        // Skip non-JSON messages
      }
    },
  });

  const displayStatus: SSEStatus = gatewayUrl ? sseStatus : "disconnected";

  // Clear send error after a few seconds
  useEffect(() => {
    if (sendError) {
      const timer = setTimeout(() => setSendError(null), 8000);
      return () => clearTimeout(timer);
    }
  }, [sendError]);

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
      setSendError(null);

      // Send to gateway if connected
      if (gatewayApi) {
        const result = await gatewayApi.sendMessage(content, sessionId ?? undefined);
        if (!result.ok && result.error) {
          setSendError(result.error);
          // Add an error message to the chat
          await addMessage({
            id: crypto.randomUUID(),
            role: "system",
            content: `⚠️ ${result.error.message}`,
            timestamp: new Date(),
          });
        }
      }
    },
    [activeSessionId, createSession, switchSession, addMessage, gatewayApi]
  );

  const handleCreateSession = useCallback(async () => {
    const session = await createSession();
    await switchSession(session.id);
  }, [createSession, switchSession]);

  // Error banner for SSE connection errors
  const connectionError = lastError || sendError;

  return (
    <div className="flex h-screen overflow-hidden bg-background">
      <Sidebar />

      <main className="flex flex-1 flex-col overflow-hidden">
        <Header
          sseStatus={displayStatus}
          sessionName={activeSession?.name || "ClawPad"}
        />

        {/* Connection error banner */}
        {connectionError && displayStatus !== "connected" && (
          <div className="border-b bg-destructive/5 px-4 py-2">
            <div className="mx-auto flex max-w-3xl items-center gap-2">
              {connectionError.kind === "basic_auth_failed" ? (
                <Shield className="h-4 w-4 shrink-0 text-destructive" />
              ) : connectionError.kind === "gateway_token_invalid" ? (
                <Key className="h-4 w-4 shrink-0 text-destructive" />
              ) : connectionError.kind === "network_error" ? (
                <WifiOff className="h-4 w-4 shrink-0 text-destructive" />
              ) : (
                <AlertTriangle className="h-4 w-4 shrink-0 text-destructive" />
              )}
              <p className="flex-1 text-xs text-destructive">
                {connectionError.message}
              </p>
              <span className="shrink-0 rounded-full bg-destructive/10 px-2 py-0.5 text-[10px] font-medium uppercase text-destructive">
                {connectionError.kind === "basic_auth_failed"
                  ? "Proxy Auth"
                  : connectionError.kind === "gateway_token_invalid"
                    ? "Token"
                    : connectionError.kind === "network_error"
                      ? "Network"
                      : "Error"}
              </span>
            </div>
          </div>
        )}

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
