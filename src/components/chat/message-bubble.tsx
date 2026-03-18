"use client";

import { Bot, User, Cog } from "lucide-react";
import { cn } from "@/lib/utils";
import { formatTime } from "@/lib/utils";
import { MarkdownRenderer } from "./markdown-renderer";
import { ToolCallCard } from "./tool-call-card";
import type { ChatMessage } from "@/types";

interface MessageBubbleProps {
  message: ChatMessage;
}

const roleConfig = {
  user: {
    icon: User,
    label: "You",
    align: "justify-end" as const,
    bubble: "bg-primary text-primary-foreground",
    iconBg: "bg-primary/10",
  },
  assistant: {
    icon: Bot,
    label: "ClawPad",
    align: "justify-start" as const,
    bubble: "bg-card border",
    iconBg: "bg-accent",
  },
  system: {
    icon: Cog,
    label: "System",
    align: "justify-start" as const,
    bubble: "bg-muted/50 border border-dashed",
    iconBg: "bg-muted",
  },
  tool: {
    icon: Cog,
    label: "Tool",
    align: "justify-start" as const,
    bubble: "bg-card border",
    iconBg: "bg-accent",
  },
};

export function MessageBubble({ message }: MessageBubbleProps) {
  const config = roleConfig[message.role];
  const Icon = config.icon;
  const isUser = message.role === "user";

  return (
    <div className={cn("flex w-full gap-3 animate-in", config.align)}>
      {/* Avatar */}
      {!isUser && (
        <div
          className={cn(
            "mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-full",
            config.iconBg
          )}
        >
          <Icon className="h-4 w-4" />
        </div>
      )}

      {/* Content */}
      <div className={cn("max-w-[85%] space-y-1", isUser && "items-end")}>
        {/* Header */}
        <div
          className={cn(
            "flex items-center gap-2 text-xs text-muted-foreground",
            isUser && "justify-end"
          )}
        >
          <span className="font-medium">{config.label}</span>
          <span>{formatTime(message.timestamp)}</span>
          {message.isStreaming && (
            <span className="flex items-center gap-1 text-primary">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-primary" />
              Streaming
            </span>
          )}
        </div>

        {/* Message bubble */}
        <div className={cn("rounded-2xl px-4 py-3", config.bubble)}>
          {isUser ? (
            <p className="whitespace-pre-wrap text-sm leading-relaxed">
              {message.content}
            </p>
          ) : (
            <MarkdownRenderer content={message.content} />
          )}
        </div>

        {/* Tool calls */}
        {message.toolCalls?.map((tc) => (
          <ToolCallCard key={tc.id} toolCall={tc} />
        ))}
      </div>

      {/* User avatar */}
      {isUser && (
        <div
          className={cn(
            "mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-full",
            config.iconBg
          )}
        >
          <Icon className="h-4 w-4" />
        </div>
      )}
    </div>
  );
}
