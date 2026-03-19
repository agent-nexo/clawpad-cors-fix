"use client";

import { create } from "zustand";
import type { ChatMessage, Session } from "@/types";

interface SessionWithMessages extends Session {
  messages: ChatMessage[];
}

interface SessionState {
  sessions: SessionWithMessages[];
  activeSessionId: string | null;
  isLoading: boolean;
  error: string | null;

  // Actions
  fetchSessions: () => Promise<void>;
  createSession: (name?: string) => Promise<SessionWithMessages>;
  switchSession: (id: string) => Promise<void>;
  renameSession: (id: string, name: string) => Promise<void>;
  deleteSession: (id: string) => Promise<void>;
  addMessage: (message: ChatMessage) => Promise<void>;
  updateLastMessage: (updater: (msg: ChatMessage) => ChatMessage) => void;
  getActiveSession: () => SessionWithMessages | null;

  // Settings
  gatewayUrl: string;
  gatewayToken: string;
  basicAuthUser: string;
  basicAuthPassword: string;
  setGatewayUrl: (url: string) => void;
  setGatewayToken: (token: string) => void;
  setBasicAuthUser: (user: string) => void;
  setBasicAuthPassword: (password: string) => void;
  loadSettings: () => void;
}

const API_BASE = "/api/sessions";

export const useSessionStore = create<SessionState>((set, get) => ({
  sessions: [],
  activeSessionId: null,
  isLoading: false,
  error: null,
  gatewayUrl: "",
  gatewayToken: "",
  basicAuthUser: "",
  basicAuthPassword: "",

  loadSettings: () => {
    if (typeof window === "undefined") return;
    const url = localStorage.getItem("clawpad-gateway-url") || "";
    const token = localStorage.getItem("clawpad-gateway-token") || "";
    const basicUser = localStorage.getItem("clawpad-basic-auth-user") || "";
    const basicPass = localStorage.getItem("clawpad-basic-auth-password") || "";
    set({
      gatewayUrl: url,
      gatewayToken: token,
      basicAuthUser: basicUser,
      basicAuthPassword: basicPass,
    });
  },

  setGatewayUrl: (url: string) => {
    localStorage.setItem("clawpad-gateway-url", url);
    set({ gatewayUrl: url });
  },

  setGatewayToken: (token: string) => {
    localStorage.setItem("clawpad-gateway-token", token);
    set({ gatewayToken: token });
  },

  setBasicAuthUser: (user: string) => {
    localStorage.setItem("clawpad-basic-auth-user", user);
    set({ basicAuthUser: user });
  },

  setBasicAuthPassword: (password: string) => {
    localStorage.setItem("clawpad-basic-auth-password", password);
    set({ basicAuthPassword: password });
  },

  fetchSessions: async () => {
    set({ isLoading: true, error: null });
    try {
      const res = await fetch(API_BASE);
      if (!res.ok) throw new Error("Failed to fetch sessions");
      const data: Session[] = await res.json();
      // Map to SessionWithMessages (messages loaded on switch)
      const sessions: SessionWithMessages[] = data.map((s) => ({
        ...s,
        createdAt: new Date(s.createdAt),
        lastActivity: new Date(s.lastActivity),
        messages: get().sessions.find((es) => es.id === s.id)?.messages || [],
      }));
      set({ sessions, isLoading: false });
    } catch (err) {
      set({ error: (err as Error).message, isLoading: false });
    }
  },

  createSession: async (name?: string) => {
    const sessionName =
      name || `Session ${new Date().toLocaleString("en-US", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit", hour12: false })}`;
    const res = await fetch(API_BASE, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: sessionName }),
    });
    if (!res.ok) throw new Error("Failed to create session");
    const newSession: Session = await res.json();
    const sessionWithMessages: SessionWithMessages = {
      ...newSession,
      createdAt: new Date(newSession.createdAt),
      lastActivity: new Date(newSession.lastActivity),
      messages: [],
    };
    set((state) => ({
      sessions: [sessionWithMessages, ...state.sessions],
      activeSessionId: newSession.id,
    }));
    return sessionWithMessages;
  },

  switchSession: async (id: string) => {
    const { sessions } = get();
    const existing = sessions.find((s) => s.id === id);

    // Load messages if not cached
    if (existing && existing.messages.length === 0) {
      try {
        const res = await fetch(`${API_BASE}/${id}`);
        if (res.ok) {
          const data = await res.json();
          const messages: ChatMessage[] = (data.messages || []).map(
            (m: Record<string, unknown>) => ({
              ...m,
              timestamp: new Date(m.timestamp as string),
            })
          );
          set((state) => ({
            sessions: state.sessions.map((s) =>
              s.id === id ? { ...s, messages } : s
            ),
            activeSessionId: id,
          }));
          return;
        }
      } catch {
        // Fall through
      }
    }

    set({ activeSessionId: id });
  },

  renameSession: async (id: string, name: string) => {
    const res = await fetch(`${API_BASE}/${id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name }),
    });
    if (!res.ok) throw new Error("Failed to rename session");
    set((state) => ({
      sessions: state.sessions.map((s) =>
        s.id === id ? { ...s, name } : s
      ),
    }));
  },

  deleteSession: async (id: string) => {
    await fetch(`${API_BASE}/${id}`, { method: "DELETE" });
    set((state) => {
      const remaining = state.sessions.filter((s) => s.id !== id);
      const newActiveId =
        state.activeSessionId === id
          ? remaining[0]?.id || null
          : state.activeSessionId;
      return { sessions: remaining, activeSessionId: newActiveId };
    });
  },

  addMessage: async (message: ChatMessage) => {
    const { activeSessionId } = get();
    if (!activeSessionId) return;

    // Add locally immediately
    set((state) => ({
      sessions: state.sessions.map((s) =>
        s.id === activeSessionId
          ? {
              ...s,
              messages: [...s.messages, message],
              messageCount: s.messageCount + 1,
              lastActivity: new Date(),
            }
          : s
      ),
    }));

    // Persist to API
    try {
      await fetch(`${API_BASE}/${activeSessionId}/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(message),
      });
    } catch {
      // Silent fail — optimistic update already applied
    }
  },

  updateLastMessage: (updater: (msg: ChatMessage) => ChatMessage) => {
    const { activeSessionId } = get();
    if (!activeSessionId) return;

    set((state) => ({
      sessions: state.sessions.map((s) => {
        if (s.id !== activeSessionId || s.messages.length === 0) return s;
        const msgs = [...s.messages];
        msgs[msgs.length - 1] = updater(msgs[msgs.length - 1]);
        return { ...s, messages: msgs };
      }),
    }));
  },

  getActiveSession: () => {
    const { sessions, activeSessionId } = get();
    return sessions.find((s) => s.id === activeSessionId) || null;
  },
}));
