// ─── Theme ───
export type ThemeName = "light" | "dark" | "slate" | "mono";

// ─── SSE / Gateway Events ───
export type SSEStatus = "connecting" | "connected" | "disconnected" | "error";

export interface SSEMessage {
  id?: string;
  event: string;
  data: string;
  timestamp: Date;
}

export interface GatewayEvent {
  type: string;
  payload: unknown;
  timestamp: string;
}

// ─── Chat ───
export type MessageRole = "user" | "assistant" | "system" | "tool";

export interface ChatMessage {
  id: string;
  role: MessageRole;
  content: string;
  timestamp: Date;
  toolCalls?: ToolCall[];
  isStreaming?: boolean;
}

export interface ToolCall {
  id: string;
  name: string;
  status: "pending" | "running" | "completed" | "error";
  input?: Record<string, unknown>;
  output?: string;
  error?: string;
  durationMs?: number;
}

// ─── Session ───
export interface Session {
  id: string;
  name: string;
  createdAt: Date;
  lastActivity: Date;
  messageCount: number;
}

// ─── Gateway Config ───
export interface GatewayConfig {
  url: string;
  token?: string;
  basicAuthUser?: string;
  basicAuthPassword?: string;
  reconnectInterval?: number;
  maxRetries?: number;
}

// ─── Gateway Errors ───
export type GatewayErrorKind =
  | "basic_auth_failed"
  | "gateway_token_invalid"
  | "network_error"
  | "unknown";

export interface GatewayError {
  kind: GatewayErrorKind;
  message: string;
  status?: number;
}
