"use client";

import { useState } from "react";
import {
  MessageSquare,
  Plus,
  Settings,
  Zap,
  PanelLeftClose,
  PanelLeftOpen,
  Github,
  Cpu,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

interface SidebarProps {
  className?: string;
}

export function Sidebar({ className }: SidebarProps) {
  const [collapsed, setCollapsed] = useState(false);

  return (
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
        <div className="mb-2 px-2 text-xs font-medium uppercase tracking-wider text-sidebar-foreground/50">
          {!collapsed && "Recent"}
        </div>
        {/* Placeholder sessions */}
        {["Gateway Debug", "Deploy Pipeline", "Research Task"].map(
          (name, i) => (
            <button
              key={i}
              className={cn(
                "mb-1 flex w-full items-center gap-2 rounded-md px-2 py-2 text-left text-sm",
                "text-sidebar-foreground/70 transition-colors",
                "hover:bg-sidebar-accent hover:text-sidebar-foreground",
                i === 0 && "bg-sidebar-accent text-sidebar-foreground"
              )}
            >
              <MessageSquare className="h-4 w-4 shrink-0" />
              {!collapsed && <span className="truncate">{name}</span>}
            </button>
          )
        )}
      </nav>

      {/* Footer */}
      <div className="border-t border-sidebar-border p-3">
        <div className={cn("flex gap-1", collapsed ? "flex-col" : "flex-row")}>
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8 text-sidebar-foreground/50"
            aria-label="Settings"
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
  );
}
