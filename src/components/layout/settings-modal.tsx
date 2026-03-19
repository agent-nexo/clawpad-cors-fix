"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import {
  X,
  Server,
  Key,
  Save,
  CheckCircle2,
  Wifi,
  WifiOff,
  Shield,
  User,
  Lock,
  AlertTriangle,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { useSessionStore } from "@/stores/session-store";
import { GatewayAPI } from "@/lib/gateway-api";
import type { GatewayError } from "@/types";

interface SettingsModalProps {
  open: boolean;
  onClose: () => void;
}

export function SettingsModal({ open, onClose }: SettingsModalProps) {
  const {
    gatewayUrl,
    gatewayToken,
    basicAuthUser,
    basicAuthPassword,
    setGatewayUrl,
    setGatewayToken,
    setBasicAuthUser,
    setBasicAuthPassword,
  } = useSessionStore();

  const [url, setUrl] = useState(gatewayUrl);
  const [token, setToken] = useState(gatewayToken);
  const [authUser, setAuthUser] = useState(basicAuthUser);
  const [authPass, setAuthPass] = useState(basicAuthPassword);
  const [saved, setSaved] = useState(false);
  const [testStatus, setTestStatus] = useState<
    "idle" | "testing" | "ok" | "error"
  >("idle");
  const [testError, setTestError] = useState<GatewayError | null>(null);
  const [testLatency, setTestLatency] = useState<number | null>(null);
  const backdropRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setUrl(gatewayUrl);
    setToken(gatewayToken);
    setAuthUser(basicAuthUser);
    setAuthPass(basicAuthPassword);
  }, [gatewayUrl, gatewayToken, basicAuthUser, basicAuthPassword, open]);

  const handleSave = useCallback(() => {
    setGatewayUrl(url.trim());
    setGatewayToken(token.trim());
    setBasicAuthUser(authUser.trim());
    setBasicAuthPassword(authPass);
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  }, [
    url,
    token,
    authUser,
    authPass,
    setGatewayUrl,
    setGatewayToken,
    setBasicAuthUser,
    setBasicAuthPassword,
  ]);

  const handleTest = useCallback(async () => {
    if (!url.trim()) return;
    setTestStatus("testing");
    setTestError(null);
    setTestLatency(null);

    const api = new GatewayAPI({
      url: url.trim(),
      token: token.trim() || undefined,
      basicAuthUser: authUser.trim() || undefined,
      basicAuthPassword: authPass || undefined,
    });

    const result = await api.healthCheck();
    setTestLatency(result.latencyMs);

    if (result.ok) {
      setTestStatus("ok");
      setTestError(null);
    } else {
      setTestStatus("error");
      setTestError(result.error ?? null);
    }

    setTimeout(() => {
      setTestStatus("idle");
      setTestError(null);
    }, 6000);
  }, [url, token, authUser, authPass]);

  // Close on escape
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    if (open) document.addEventListener("keydown", handler);
    return () => document.removeEventListener("keydown", handler);
  }, [open, onClose]);

  if (!open) return null;

  const errorIcon = testError?.kind === "basic_auth_failed" ? (
    <Shield className="h-4 w-4 text-destructive" />
  ) : testError?.kind === "gateway_token_invalid" ? (
    <Key className="h-4 w-4 text-destructive" />
  ) : (
    <AlertTriangle className="h-4 w-4 text-destructive" />
  );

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
          "relative z-10 w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl border bg-card p-6 shadow-2xl",
          "slide-up"
        )}
      >
        {/* Header */}
        <div className="mb-6 flex items-center justify-between">
          <h2 className="text-lg font-semibold">Gateway Settings</h2>
          <Button
            variant="ghost"
            size="icon"
            onClick={onClose}
            className="h-8 w-8"
          >
            <X className="h-4 w-4" />
          </Button>
        </div>

        <div className="space-y-5">
          {/* Gateway URL */}
          <div>
            <label className="mb-1.5 flex items-center gap-2 text-sm font-medium">
              <Server className="h-4 w-4 text-muted-foreground" />
              Gateway URL
            </label>
            <input
              type="url"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://srv1275939.tail66e5e9.ts.net/events"
              className={cn(
                "w-full rounded-lg border bg-background px-3 py-2.5 text-sm",
                "placeholder:text-muted-foreground",
                "focus:outline-none focus:ring-2 focus:ring-ring"
              )}
            />
            <p className="mt-1 text-xs text-muted-foreground">
              The SSE endpoint of your OpenClaw Gateway.{" "}
              <span className="text-muted-foreground/70">
                wss:// and ws:// URLs are automatically converted to https/http.
                Requests are proxied server-side to avoid CORS issues.
              </span>
            </p>
          </div>

          {/* Nginx Basic Auth section */}
          <div className="rounded-lg border border-dashed p-4">
            <div className="mb-3 flex items-center gap-2 text-sm font-medium">
              <Shield className="h-4 w-4 text-muted-foreground" />
              Proxy Authentication (Nginx)
            </div>
            <p className="mb-3 text-xs text-muted-foreground">
              Required when your gateway is behind Nginx with Basic Auth
              (e.g., Dokploy reverse proxy).
            </p>

            <div className="grid grid-cols-2 gap-3">
              {/* Username */}
              <div>
                <label className="mb-1 flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                  <User className="h-3 w-3" />
                  Username
                </label>
                <input
                  type="text"
                  value={authUser}
                  onChange={(e) => setAuthUser(e.target.value)}
                  placeholder="dokploy"
                  autoComplete="username"
                  className={cn(
                    "w-full rounded-lg border bg-background px-3 py-2 text-sm",
                    "placeholder:text-muted-foreground",
                    "focus:outline-none focus:ring-2 focus:ring-ring",
                    testError?.kind === "basic_auth_failed" &&
                      "border-destructive ring-1 ring-destructive"
                  )}
                />
              </div>

              {/* Password */}
              <div>
                <label className="mb-1 flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                  <Lock className="h-3 w-3" />
                  Password
                </label>
                <input
                  type="password"
                  value={authPass}
                  onChange={(e) => setAuthPass(e.target.value)}
                  placeholder="••••••••"
                  autoComplete="current-password"
                  className={cn(
                    "w-full rounded-lg border bg-background px-3 py-2 text-sm",
                    "placeholder:text-muted-foreground",
                    "focus:outline-none focus:ring-2 focus:ring-ring",
                    testError?.kind === "basic_auth_failed" &&
                      "border-destructive ring-1 ring-destructive"
                  )}
                />
              </div>
            </div>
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
                "focus:outline-none focus:ring-2 focus:ring-ring",
                testError?.kind === "gateway_token_invalid" &&
                  "border-destructive ring-1 ring-destructive"
              )}
            />
            <p className="mt-1 text-xs text-muted-foreground">
              OpenClaw Gateway authentication token
            </p>
          </div>
        </div>

        {/* Error feedback */}
        {testError && testStatus === "error" && (
          <div className="mt-4 flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/5 p-3">
            {errorIcon}
            <div className="flex-1">
              <p className="text-sm font-medium text-destructive">
                {testError.kind === "basic_auth_failed"
                  ? "Proxy Auth Failed"
                  : testError.kind === "gateway_token_invalid"
                    ? "Invalid Gateway Token"
                    : testError.kind === "network_error"
                      ? "Connection Failed"
                      : "Error"}
              </p>
              <p className="mt-0.5 text-xs text-muted-foreground">
                {testError.message}
              </p>
            </div>
          </div>
        )}

        {/* Success feedback */}
        {testStatus === "ok" && (
          <div className="mt-4 flex items-center gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/5 p-3">
            <CheckCircle2 className="h-4 w-4 text-emerald-500" />
            <p className="text-sm text-emerald-600 dark:text-emerald-400">
              Connected successfully
              {testLatency !== null && ` (${testLatency}ms)`}
            </p>
          </div>
        )}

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
            across sessions but are local to this device. Passwords are stored
            locally and never sent to any third party.
          </p>
        </div>
      </div>
    </div>
  );
}
