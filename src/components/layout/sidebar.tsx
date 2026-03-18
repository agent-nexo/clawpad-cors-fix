"use client";

import { useState, useCallback, useRef, useEffect } from "react";
import {
  MessageSquare,
  Plus,
  Settings,
  Zap,
  PanelLeftClose,
  PanelLeftOpen,
  Github,
  Cpu,
  Pencil,
  Trash2,
  Check,
  X,
  MoreHorizontal,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { useSessionStore } from "@/stores/session-store";
import { SettingsModal } from "./settings-modal";

interface SidebarProps {
  className?: string;
}

export function Sidebar({ className }: SidebarProps) {
  const [collapsed, setCollapsed] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editValue, setEditValue] = useState("");
  const [menuOpenId, setMenuOpenId] = useState<string | null>(null);

  const {
    sessions,
    activeSessionId,
    createSession,
    switchSession,
    renameSession,
    deleteSession,
    fetchSessions,
  } = useSessionStore();

  const editInputRef = useRef<HTMLInputElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  // Load sessions on mount
  useEffect(() => {
    fetchSessions();
  }, [fetchSessions]);

  // Focus input when editing
  useEffect(() => {
    if (editingId && editInputRef.current) {
      editInputRef.current.focus();
      editInputRef.current.select();
    }
  }, [editingId]);

  // Close context menu on outside click
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpenId(null);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  const handleNewSession = useCallback(async () => {
    try {
      const session = await createSession();
      await switchSession(session.id);
    } catch {
      // Handle error silently
    }
  }, [createSession, switchSession]);

  const handleStartRename = useCallback(
    (id: string, currentName: string) => {
      setEditingId(id);
      setEditValue(currentName);
      setMenuOpenId(null);
    },
    []
  );

  const handleConfirmRename = useCallback(async () => {
    if (editingId && editValue.trim()) {
      await renameSession(editingId, editValue.trim());
    }
    setEditingId(null);
    setEditValue("");
  }, [editingId, editValue, renameSession]);

  const handleCancelRename = useCallback(() => {
    setEditingId(null);
    setEditValue("");
  }, []);

  const handleDelete = useCallback(
    async (id: string) => {
      setMenuOpenId(null);
      await deleteSession(id);
    },
    [deleteSession]
  );

  // Group sessions by relative date
  const groupedSessions = groupSessionsByDate(sessions);

  return (
    <>
      <aside
        className={cn(
          "flex h-full flex-col border-r bg-sidebar text-sidebar-foreground",
          "transition-all duration-300",
          collapsed ? "w-16" : "w-64",
          className
        )}
      >
        {/* Header */}
        <div className="flex h-14 items-center justify-between border-b border-sidebar-border px-4">
          {!collapsed && (
            <div className="flex items-center gap-2">
              <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary">
                <Zap className="h-4 w-4 text-primary-foreground" />
              </div>
              <span className="text-sm font-bold tracking-tight">ClawPad</span>
            </div>
          )}
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setCollapsed(!collapsed)}
            className="h-8 w-8 text-sidebar-foreground/70 hover:text-sidebar-foreground"
          >
            {collapsed ? (
              <PanelLeftOpen className="h-4 w-4" />
            ) : (
              <PanelLeftClose className="h-4 w-4" />
            )}
          </Button>
        </div>

        {/* New Chat */}
        <div className="p-3">
          <Button
            variant="outline"
            onClick={handleNewSession}
            className={cn(
              "w-full justify-start gap-2 border-sidebar-border",
              collapsed && "justify-center px-0"
            )}
          >
            <Plus className="h-4 w-4" />
            {!collapsed && <span>New Session</span>}
          </Button>
        </div>

        {/* Session list */}
        <nav className="flex-1 overflow-y-auto px-3">
          {sessions.length === 0 && !collapsed && (
            <p className="px-2 py-4 text-center text-xs text-sidebar-foreground/40">
              No sessions yet.
              <br />
              Create one to get started.
            </p>
          )}

          {groupedSessions.map((group) => (
            <div key={group.label} className="mb-3">
              {!collapsed && (
                <div className="mb-1.5 px-2 text-[10px] font-semibold uppercase tracking-widest text-sidebar-foreground/40">
                  {group.label}
                </div>
              )}

              {group.sessions.map((session) => {
                const isActive = session.id === activeSessionId;
                const isEditing = editingId === session.id;

                return (
                  <div
                    key={session.id}
                    className={cn(
                      "group relative mb-0.5 flex w-full items-center rounded-md",
                      "transition-colors duration-150",
                      isActive
                        ? "bg-sidebar-accent text-sidebar-foreground"
                        : "text-sidebar-foreground/70 hover:bg-sidebar-accent/50 hover:text-sidebar-foreground"
                    )}
                  >
                    {isEditing ? (
                      <div className="flex w-full items-center gap-1 px-2 py-1.5">
                        <input
                          ref={editInputRef}
                          value={editValue}
                          onChange={(e) => setEditValue(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") handleConfirmRename();
                            if (e.key === "Escape") handleCancelRename();
                          }}
                          className="min-w-0 flex-1 rounded bg-background px-1.5 py-0.5 text-sm text-foreground outline-none ring-1 ring-ring"
                        />
                        <button
                          onClick={handleConfirmRename}
                          className="rounded p-0.5 hover:bg-sidebar-accent"
                        >
                          <Check className="h-3.5 w-3.5 text-emerald-500" />
                        </button>
                        <button
                          onClick={handleCancelRename}
                          className="rounded p-0.5 hover:bg-sidebar-accent"
                        >
                          <X className="h-3.5 w-3.5 text-muted-foreground" />
                        </button>
                      </div>
                    ) : (
                      <button
                        onClick={() => switchSession(session.id)}
                        className="flex min-w-0 flex-1 items-center gap-2 px-2 py-2 text-left text-sm"
                      >
                        <MessageSquare className="h-4 w-4 shrink-0" />
                        {!collapsed && (
                          <span className="truncate">{session.name}</span>
                        )}
                      </button>
                    )}

                    {/* Context menu trigger */}
                    {!collapsed && !isEditing && (
                      <div className="relative" ref={menuOpenId === session.id ? menuRef : undefined}>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setMenuOpenId(
                              menuOpenId === session.id ? null : session.id
                            );
                          }}
                          className={cn(
                            "mr-1 rounded p-1 opacity-0 transition-opacity",
                            "hover:bg-sidebar-accent",
                            "group-hover:opacity-100",
                            menuOpenId === session.id && "opacity-100"
                          )}
                        >
                          <MoreHorizontal className="h-3.5 w-3.5" />
                        </button>

                        {/* Dropdown */}
                        {menuOpenId === session.id && (
                          <div
                            className={cn(
                              "absolute left-0 top-full z-50 mt-1 w-36 animate-in",
                              "rounded-lg border bg-popover p-1 shadow-lg"
                            )}
                          >
                            <button
                              onClick={() =>
                                handleStartRename(session.id, session.name)
                              }
                              className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-sm hover:bg-accent"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                              Rename
                            </button>
                            <button
                              onClick={() => handleDelete(session.id)}
                              className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-sm text-destructive hover:bg-destructive/10"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                              Delete
                            </button>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          ))}
        </nav>

        {/* Footer */}
        <div className="border-t border-sidebar-border p-3">
          <div
            className={cn("flex gap-1", collapsed ? "flex-col" : "flex-row")}
          >
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8 text-sidebar-foreground/50"
              aria-label="Settings"
              onClick={() => setSettingsOpen(true)}
            >
              <Settings className="h-4 w-4" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8 text-sidebar-foreground/50"
              aria-label="System info"
            >
              <Cpu className="h-4 w-4" />
            </Button>
            <a
              href="https://github.com/agent-nexo/clawpad"
              target="_blank"
              rel="noopener noreferrer"
            >
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8 text-sidebar-foreground/50"
                aria-label="GitHub"
              >
                <Github className="h-4 w-4" />
              </Button>
            </a>
          </div>
        </div>
      </aside>

      <SettingsModal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
      />
    </>
  );
}

// ── Helpers ──

interface SessionGroup {
  label: string;
  sessions: Array<{
    id: string;
    name: string;
    createdAt: Date;
    lastActivity: Date;
    messageCount: number;
  }>;
}

function groupSessionsByDate(
  sessions: Array<{
    id: string;
    name: string;
    createdAt: Date;
    lastActivity: Date;
    messageCount: number;
  }>
): SessionGroup[] {
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const yesterday = new Date(today.getTime() - 86400000);
  const weekAgo = new Date(today.getTime() - 7 * 86400000);

  const groups: Record<string, SessionGroup> = {};

  for (const s of sessions) {
    const d = new Date(s.lastActivity);
    let label: string;

    if (d >= today) {
      label = "Today";
    } else if (d >= yesterday) {
      label = "Yesterday";
    } else if (d >= weekAgo) {
      label = "This Week";
    } else {
      label = "Older";
    }

    if (!groups[label]) {
      groups[label] = { label, sessions: [] };
    }
    groups[label].sessions.push(s);
  }

  const order = ["Today", "Yesterday", "This Week", "Older"];
  return order.filter((k) => groups[k]).map((k) => groups[k]);
}
