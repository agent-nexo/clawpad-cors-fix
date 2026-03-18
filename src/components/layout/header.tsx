"use client";

import { Wifi, WifiOff, Activity, Radio } from "lucide-react";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { ThemeSwitcher } from "@/components/theme/theme-switcher";
import type { SSEStatus } from "@/types";

interface HeaderProps {
  sseStatus: SSEStatus;
  sessionName?: string;
}

const statusConfig: Record<
  SSEStatus,
  {
    icon: typeof Wifi;
    label: string;
    variant: "success" | "warning" | "destructive" | "secondary";
  }
> = {
  connected: { icon: Wifi, label: "Live", variant: "success" },
  connecting: { icon: Radio, label: "Connecting", variant: "warning" },
  disconnected: { icon: WifiOff, label: "Offline", variant: "secondary" },
  error: { icon: Activity, label: "Error", variant: "destructive" },
};

export function Header({
  sseStatus,
  sessionName = "ClawPad",
}: HeaderProps) {
  const status = statusConfig[sseStatus];
  const StatusIcon = status.icon;

  return (
    <header className="flex h-14 items-center justify-between border-b bg-background px-6">
      <div className="flex items-center gap-3">
        <h1 className="text-sm font-semibold">{sessionName}</h1>
        <Badge variant={status.variant} className="gap-1.5">
          <StatusIcon
            className={cn(
              "h-3 w-3",
              sseStatus === "connecting" && "animate-pulse",
              sseStatus === "connected" && "text-emerald-500"
            )}
          />
          {status.label}
        </Badge>
      </div>

      <div className="flex items-center gap-2">
        <ThemeSwitcher />
      </div>
    </header>
  );
}
