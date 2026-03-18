"use client";

import { useTheme } from "./theme-provider";
import { themes } from "@/lib/themes";
import { cn } from "@/lib/utils";
import { Palette } from "lucide-react";
import { useState, useRef, useEffect } from "react";

export function ThemeSwitcher() {
  const { theme, setTheme } = useTheme();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  // Close on click outside
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setOpen(!open)}
        className={cn(
          "flex items-center gap-2 rounded-md px-3 py-2 text-sm",
          "hover:bg-accent hover:text-accent-foreground",
          "transition-colors duration-200"
        )}
        aria-label="Change theme"
      >
        <Palette className="h-4 w-4" />
        <span className="hidden sm:inline">Theme</span>
      </button>

      {open && (
        <div
          className={cn(
            "absolute right-0 top-full z-50 mt-2 w-56 animate-in",
            "rounded-lg border bg-popover p-1 shadow-lg"
          )}
        >
          {themes.map((t) => (
            <button
              key={t.name}
              onClick={() => {
                setTheme(t.name);
                setOpen(false);
              }}
              className={cn(
                "flex w-full items-center gap-3 rounded-md px-3 py-2.5 text-left text-sm",
                "transition-colors duration-150",
                theme === t.name
                  ? "bg-accent text-accent-foreground"
                  : "hover:bg-accent/50"
              )}
            >
              <span className="text-lg">{t.icon}</span>
              <div>
                <div className="font-medium">{t.label}</div>
                <div className="text-xs text-muted-foreground">
                  {t.description}
                </div>
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
