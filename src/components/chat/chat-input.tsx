"use client";

import { useState, useRef, useCallback, type KeyboardEvent } from "react";
import { Send, Paperclip, Mic, StopCircle } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

interface ChatInputProps {
  onSend: (message: string) => void;
  disabled?: boolean;
  placeholder?: string;
  isStreaming?: boolean;
  onStop?: () => void;
}

export function ChatInput({
  onSend,
  disabled = false,
  placeholder = "Message ClawPad...",
  isStreaming = false,
  onStop,
}: ChatInputProps) {
  const [value, setValue] = useState("");
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const handleSend = useCallback(() => {
    const trimmed = value.trim();
    if (!trimmed || disabled) return;
    onSend(trimmed);
    setValue("");
    if (textareaRef.current) {
      textareaRef.current.style.height = "auto";
    }
  }, [value, disabled, onSend]);

  const handleKeyDown = useCallback(
    (e: KeyboardEvent<HTMLTextAreaElement>) => {
      if (e.key === "Enter" && !e.shiftKey) {
        e.preventDefault();
        handleSend();
      }
    },
    [handleSend]
  );

  // Auto-resize textarea
  const handleInput = useCallback(() => {
    const ta = textareaRef.current;
    if (!ta) return;
    ta.style.height = "auto";
    ta.style.height = Math.min(ta.scrollHeight, 200) + "px";
  }, []);

  return (
    <div className="border-t bg-background p-4">
      <div
        className={cn(
          "flex items-end gap-2 rounded-2xl border bg-card px-4 py-3",
          "transition-colors focus-within:ring-1 focus-within:ring-ring"
        )}
      >
        {/* Attachment button */}
        <Button
          variant="ghost"
          size="icon"
          className="h-8 w-8 shrink-0 text-muted-foreground"
          aria-label="Attach file"
        >
          <Paperclip className="h-4 w-4" />
        </Button>

        {/* Textarea */}
        <textarea
          ref={textareaRef}
          value={value}
          onChange={(e) => {
            setValue(e.target.value);
            handleInput();
          }}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          disabled={disabled}
          rows={1}
          className={cn(
            "max-h-[200px] min-h-[24px] flex-1 resize-none bg-transparent",
            "text-sm leading-6 text-foreground placeholder:text-muted-foreground",
            "focus:outline-none disabled:cursor-not-allowed disabled:opacity-50"
          )}
        />

        {/* Voice button */}
        <Button
          variant="ghost"
          size="icon"
          className="h-8 w-8 shrink-0 text-muted-foreground"
          aria-label="Voice input"
        >
          <Mic className="h-4 w-4" />
        </Button>

        {/* Send / Stop */}
        {isStreaming ? (
          <Button
            variant="destructive"
            size="icon"
            className="h-8 w-8 shrink-0"
            onClick={onStop}
            aria-label="Stop generating"
          >
            <StopCircle className="h-4 w-4" />
          </Button>
        ) : (
          <Button
            variant="default"
            size="icon"
            className="h-8 w-8 shrink-0"
            onClick={handleSend}
            disabled={disabled || !value.trim()}
            aria-label="Send message"
          >
            <Send className="h-4 w-4" />
          </Button>
        )}
      </div>

      <p className="mt-2 text-center text-[11px] text-muted-foreground">
        ClawPad connects to your OpenClaw Gateway via SSE.{" "}
        <kbd className="rounded border bg-muted px-1 py-0.5 text-[10px]">
          Shift+Enter
        </kbd>{" "}
        for new line.
      </p>
    </div>
  );
}
