import type { ThemeName } from "@/types";

export interface ThemeDefinition {
  name: ThemeName;
  label: string;
  icon: string;
  description: string;
}

export const themes: ThemeDefinition[] = [
  {
    name: "light",
    label: "Light",
    icon: "☀️",
    description: "Clean and bright for daytime work",
  },
  {
    name: "dark",
    label: "Dark",
    icon: "🌙",
    description: "Easy on the eyes, perfect for late nights",
  },
  {
    name: "slate",
    label: "Slate",
    icon: "🌊",
    description: "Deep blue tones for focused sessions",
  },
  {
    name: "mono",
    label: "Mono",
    icon: "⚫",
    description: "Pure monochrome, zero distractions",
  },
];

/**
 * Apply a theme class to the document root.
 * Removes all other theme classes first for clean transitions.
 */
export function applyTheme(theme: ThemeName): void {
  const root = document.documentElement;
  const allThemeClasses: ThemeName[] = ["light", "dark", "slate", "mono"];

  allThemeClasses.forEach((t) => root.classList.remove(t));

  if (theme !== "light") {
    root.classList.add(theme);
  }

  localStorage.setItem("clawpad-theme", theme);
}

/**
 * Get the persisted theme or fall back to system preference.
 */
export function getPersistedTheme(): ThemeName {
  if (typeof window === "undefined") return "dark";

  const stored = localStorage.getItem("clawpad-theme") as ThemeName | null;
  if (stored && ["light", "dark", "slate", "mono"].includes(stored)) {
    return stored;
  }

  return window.matchMedia("(prefers-color-scheme: dark)").matches
    ? "dark"
    : "light";
}
