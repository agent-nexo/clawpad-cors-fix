"use client";

import { useState } from "react";
import {
  ChevronDown,
  ChevronRight,
  Loader2,
  CheckCircle2,
  XCircle,
  Clock,
  Wrench,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { CodeBlock } from "./code-block";
import type { ToolCall } from "@/types";

interface ToolCallCardProps {
  toolCall: ToolCall;
}

const statusConfig = {
  pending: {
    icon: Clock,
    label: "Pending",
    badge: "secondary" as const,
    iconClass: "text-muted-foreground",
  },
  running: {
    icon: Loader2,
    label: "Running",
    badge: "warning" as const,
    iconClass: "text-amber-500 animate-spin",
  },
  completed: {
    icon: CheckCircle2,
    label: "Completed",
    badge: "success" as const,
    iconClass: "text-emerald-500",
  },
  error: {
    icon: XCircle,
    label: "Error",
    badge: "destructive" as const,
    iconClass: "text-destructive",
  },
};

/**
 * Interactive, collapsible tool call component.
 * Shows tool name, status, input/output, and execution time.
 */
export function ToolCallCard({ toolCall }: ToolCallCardProps) {
  const [expanded, setExpanded] = useState(false);
  const config = statusConfig[toolCall.status];
  const StatusIcon = config.icon;

  return (
    <div
      className={cn(
        "my-2 overflow-hidden rounded-lg border transition-colors",
        toolCall.status === "error" && "border-destructive/30",
        toolCall.status === "running" && "border-amber-500/30"
      )}
    >
      {/* Header */}
      <button
        onClick={() => setExpanded(!expanded)}
        className={cn(
          "flex w-full items-center gap-3 px-4 py-3 text-left",
          "bg-muted/30 transition-colors hover:bg-muted/50"
        )}
      >
        {expanded ? (
          <ChevronDown className="h-4 w-4 shrink-0 text-muted-foreground" />
        ) : (
          <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
        )}

        <Wrench className="h-4 w-4 shrink-0 text-muted-foreground" />

        <span className="font-mono text-sm font-medium">{toolCall.name}</span>

        <div className="ml-auto flex items-center gap-2">
          {toolCall.durationMs !== undefined && (
            <span className="text-xs text-muted-foreground">
              {toolCall.durationMs < 1000
                ? `${toolCall.durationMs}ms`
                : `${(toolCall.durationMs / 1000).toFixed(1)}s`}
            </span>
          )}
          <Badge variant={config.badge} className="gap-1">
            <StatusIcon className={cn("h-3 w-3", config.iconClass)} />
            {config.label}
          </Badge>
        </div>
      </button>

      {/* Expanded content */}
      {expanded && (
        <div className="animate-in space-y-3 border-t p-4">
          {/* Input */}
          {toolCall.input && Object.keys(toolCall.input).length > 0 && (
            <div>
              <p className="mb-1 text-xs font-medium uppercase tracking-wider text-muted-foreground">
                Input
              </p>
              <CodeBlock
                code={JSON.stringify(toolCall.input, null, 2)}
                language="json"
                showLineNumbers={false}
              />
            </div>
          )}

          {/* Output */}
          {toolCall.output && (
            <div>
              <p className="mb-1 text-xs font-medium uppercase tracking-wider text-muted-foreground">
                Output
              </p>
              <CodeBlock
                code={toolCall.output}
                language="text"
                showLineNumbers={false}
              />
            </div>
          )}

          {/* Error */}
          {toolCall.error && (
            <div>
              <p className="mb-1 text-xs font-medium uppercase tracking-wider text-destructive">
                Error
              </p>
              <div className="rounded-md bg-destructive/10 p-3 text-sm text-destructive">
                {toolCall.error}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
