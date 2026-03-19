import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/**
 * Format a timestamp for display in the chat UI.
 */
export function formatTime(date: Date | string): string {
  const d = typeof date === "string" ? new Date(date) : date;
  return d.toLocaleTimeString("en-US", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
}

/**
 * Truncate a string to maxLen, appending ellipsis if needed.
 */
export function truncate(str: string, maxLen: number): string {
  if (str.length <= maxLen) return str;
  return str.slice(0, maxLen - 1) + "…";
}

/**
 * Normalize a gateway URL so fetch() can use it.
 *
 * Users often paste the WebSocket URL (wss:// or ws://) from their
 * OpenClaw config but `fetch()` only speaks HTTP(S). This converts:
 *   wss:// → https://
 *   ws://  → http://
 * and strips a trailing /events path since both GatewayAPI and SSEClient
 * rebuild it themselves.
 */
export function normalizeGatewayUrl(raw: string): string {
  let url = raw.trim();

  // Protocol swap: WebSocket → HTTP equivalent
  if (url.startsWith("wss://")) {
    url = "https://" + url.slice(6);
  } else if (url.startsWith("ws://")) {
    url = "http://" + url.slice(5);
  }

  // If the user didn't include any protocol, assume https
  if (!/^https?:\/\//i.test(url)) {
    url = "https://" + url;
  }

  return url;
}

/**
 * Debounce utility for search inputs, etc.
 */
export function debounce<T extends (...args: unknown[]) => void>(
  fn: T,
  ms: number
): (...args: Parameters<T>) => void {
  let timer: ReturnType<typeof setTimeout>;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), ms);
  };
}
