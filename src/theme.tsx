import { createContext, useContext, useState, useMemo, useCallback, type ReactNode } from "react";
import type { Severity } from "./types";

/**
 * Theme color definitions for Diffy
 * All colors are terminal-compatible hex values
 */
export interface ThemeColors {
  name: string;

  // Primary UI colors
  primary: string;
  secondary: string;
  accent: string;

  // Text colors
  text: string;
  textMuted: string;
  textDim: string;

  // Border colors
  border: string;
  borderFocus: string;

  // Semantic colors
  error: string;
  warning: string;
  success: string;
  info: string;

  // Diff colors
  diffAdded: string;
  diffRemoved: string;
  diffContext: string;
  diffHeader: string;
  diffAddedBg: string;
  diffRemovedBg: string;

  // Selection colors
  selectedBg: string;

  // Severity colors
  severityHigh: string;
  severityMedium: string;
  severityLow: string;
}

// Vesper theme - dark with mint green accent
export const vesperTheme: ThemeColors = {
  name: "vesper",

  // Primary UI colors
  primary: "#99FFE4",      // mint green (vesper accent)
  secondary: "#FFC799",    // orange
  accent: "#FF99CC",       // pink

  // Text colors
  text: "#FFFFFF",
  textMuted: "#A0A0A0",
  textDim: "#505050",

  // Border colors
  border: "#505050",
  borderFocus: "#99FFE4",  // matches primary

  // Semantic colors
  error: "#FF8080",
  warning: "#FFC799",
  success: "#99FFE4",
  info: "#80C0FF",

  // Diff colors
  diffAdded: "#99FFE4",    // mint green
  diffRemoved: "#FF8080",  // red
  diffContext: "#A0A0A0",  // muted
  diffHeader: "#FFC799",   // orange/secondary
  diffAddedBg: "#1a3a2a",  // dark green
  diffRemovedBg: "#3a1a1a", // dark red

  // Selection colors
  selectedBg: "#2a2015",   // dark orange tint

  // Severity colors
  severityHigh: "#FF8080",
  severityMedium: "#FFC799",
  severityLow: "#99FFE4",
};

// Theme registry for future theme switching
export const themes: Record<string, ThemeColors> = {
  vesper: vesperTheme,
};

// ============================================================================
// THEME CONTEXT
// ============================================================================

type ThemeName = keyof typeof themes;
const AVAILABLE_THEMES = Object.keys(themes) as ThemeName[];
const DEFAULT_THEME_NAME: ThemeName = "vesper";

interface ThemeContextType {
  theme: ThemeColors;
  themeName: ThemeName;
  setTheme: (name: string) => void;
  availableThemes: readonly ThemeName[];
}

const ThemeContext = createContext<ThemeContextType | null>(null);

interface ThemeProviderProps {
  children: ReactNode;
  initialTheme?: string;
}

export function ThemeProvider({ children, initialTheme = DEFAULT_THEME_NAME }: ThemeProviderProps) {
  const normalizedInitialTheme: ThemeName = themes[initialTheme] ? initialTheme as ThemeName : DEFAULT_THEME_NAME;
  const [themeName, setThemeName] = useState<ThemeName>(normalizedInitialTheme);

  const setTheme = useCallback((name: string) => {
    if (themes[name]) {
      setThemeName(name as ThemeName);
    }
  }, []);

  const value = useMemo<ThemeContextType>(() => ({
    theme: themes[themeName] ?? themes[DEFAULT_THEME_NAME]!,
    themeName,
    setTheme,
    availableThemes: AVAILABLE_THEMES,
  }), [themeName, setTheme]);

  return (
    <ThemeContext.Provider value={value}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme(): ThemeContextType {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error("useTheme must be used within a ThemeProvider");
  }
  return context;
}

// ============================================================================
// HELPER FUNCTIONS
// ============================================================================

const SEVERITY_COLOR_MAP: Record<Severity, keyof ThemeColors> = {
  high: "severityHigh",
  medium: "severityMedium",
  low: "severityLow",
} as const;

export function getSeverityColor(theme: ThemeColors, severity: Severity): string {
  return theme[SEVERITY_COLOR_MAP[severity]];
}
