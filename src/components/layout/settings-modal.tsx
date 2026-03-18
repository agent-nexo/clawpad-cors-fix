"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { X, Server, Key, Save, CheckCircle2, Wifi, WifiOff } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { useSessionStore } from "@/stores/session-store";

interface SettingsModalProps {
  open: boolean;
  onClose: () => void;
}

export function SettingsModal({ open, onClose }: SettingsModalProps) {
  const { gatewayUrl, gatewayToken, setGatewayUrl, setGatewayToken } =
    useSessionStore();

  const [url, setUrl] = useState(gatewayUrl);
  const [token, setToken] = useState(gatewayToken);
  const [saved, setSaved] = useState(false);
  const [testStatus, setTestStatus] = useState<
    "idle" | "testing" | "ok" | "error"
  >("idle");
  const backdropRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setUrl(gatewayUrl);
    setToken(gatewayToken);
  }, [gatewayUrl, gatewayToken, open]);

  const handleSave = useCallback(() => {
    setGatewayUrl(url.trim());
    setGatewayToken(token.trim());
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  }, [url, token, setGatewayUrl, setGatewayToken]);

  const handleTest = useCallback(async () => {
    if (!url.trim()) return;
    setTestStatus("testing");
    try {
      const testUrl = new URL(url.trim());
      testUrl.pathname = testUrl.pathname.replace(/\/events\/?$/, "/health");
      if (testUrl.pathname === new URL(url.trim()).pathname) {
        testUrl.pathname = "/health";
      }
      const res = await fetch(testUrl.toString(), {
        signal: AbortSignal.timeout(5000),
        headers: token.trim()
          ? { Authorization: `Bearer ${token.trim()}` }
          : {},
      });
      setTestStatus(res.ok ? "ok" : "error");
    } catch {
      setTestStatus("error");
    }
    setTimeout(() => setTestStatus("idle"), 3000);
  }, [url, token]);

  // Close on escape
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    if (open) document.addEventListener("keydown", handler);
    return () => document.removeEventListener("keydown", handler);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      ref={backdropRef}
      className="fixed inset-0 z-50 flex items-center justify-center"
      onClick={(e) => e.target === backdropRef.current && onClose()}
    >
      {/* Backdrop */}
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm animate-in" />

      {/* Modal */}
      <div
        className={cn(
          "relative z-10 w-full max-w-lg rounded-2xl border bg-card p-6 shadow-2xl",
          "slide-up"
        )}
      >
        {/* Header */}
        <div className="mb-6 flex items-center justify-between">
          <h2 className="text-lg font-semibold">Settings</h2>
          <Button
            variant="ghost"
            size="icon"
            onClick={onClose}
            className="h-8 w-8"
          >
            <X className="h-4 w-4" />
          </Button>
        </div>

        {/* Gateway URL */}
        <div className="space-y-4">
          <div>
            <label className="mb-1.5 flex items-center gap-2 text-sm font-medium">
              <Server className="h-4 w-4 text-muted-foreground" />
              Gateway URL
            </label>
            <input
              type="url"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="http://100.x.x.x:8000/events"
              className={cn(
                "w-full rounded-lg border bg-background px-3 py-2.5 text-sm",
                "placeholder:text-muted-foreground",
                "focus:outline-none focus:ring-2 focus:ring-ring"
              )}
            />
            <p className="mt-1 text-xs text-muted-foreground">
              The SSE endpoint of your OpenClaw Gateway
            </p>
          </div>

          {/* Gateway Token */}
          <div>
            <label className="mb-1.5 flex items-center gap-2 text-sm font-medium">
              <Key className="h-4 w-4 text-muted-foreground" />
              Gateway Token
            </label>
            <input
              type="password"
              value={token}
              onChange={(e) => setToken(e.target.value)}
              placeholder="your-gateway-token"
              className={cn(
                "w-full rounded-lg border bg-background px-3 py-2.5 text-sm font-mono",
                "placeholder:font-sans placeholder:text-muted-foreground",
                "focus:outline-none focus:ring-2 focus:ring-ring"
              )}
            />
            <p className="mt-1 text-xs text-muted-foreground">
              Authentication token for the Gateway (optional)
            </p>
          </div>
        </div>

        {/* Actions */}
        <div className="mt-6 flex items-center gap-3">
          <Button onClick={handleSave} className="gap-2">
            {saved ? (
              <>
                <CheckCircle2 className="h-4 w-4" />
                Saved!
              </>
            ) : (
              <>
                <Save className="h-4 w-4" />
                Save Settings
              </>
            )}
          </Button>
          <Button
            variant="outline"
            onClick={handleTest}
            disabled={!url.trim() || testStatus === "testing"}
            className="gap-2"
          >
            {testStatus === "testing" ? (
              <>
                <Wifi className="h-4 w-4 animate-pulse" />
                Testing...
              </>
            ) : testStatus === "ok" ? (
              <>
                <Wifi className="h-4 w-4 text-emerald-500" />
                Connected!
              </>
            ) : testStatus === "error" ? (
              <>
                <WifiOff className="h-4 w-4 text-destructive" />
                Failed
              </>
            ) : (
              <>
                <Wifi className="h-4 w-4" />
                Test Connection
              </>
            )}
          </Button>
        </div>

        {/* Info */}
        <div className="mt-4 rounded-lg bg-muted/50 p-3">
          <p className="text-xs text-muted-foreground">
            Settings are stored in your browser&apos;s localStorage. They persist
            across sessions but are local to this device.
          </p>
        </div>
      </div>
    </div>
  );
}
