import { useState, useCallback } from "react";
import { createCliRenderer } from "@opentui/core";
import { createRoot, createElement } from "@opentui/react";
import { ErrorBoundary } from "./components/ErrorBoundary";
import { ScopeScreen } from "./components/ScopeScreen";
import { ReviewScreen } from "./components/ReviewScreen";
import { ThemeProvider } from "./theme";
import { LLMProvider } from "./llm/context";
import { loadSession } from "./data/loadSession";
import type { ScopeType, Session, Scope } from "./types";

type AppScreen = "scope" | "review";

function App() {
  const [currentScreen, setCurrentScreen] = useState<AppScreen>("scope");
  const [session, setSession] = useState<Session | null>(null);

  const handleScopeSelect = useCallback((type: ScopeType, value: string) => {
    // Build the scope object
    const scope: Scope = {
      type,
      value,
      display: value,
    };

    // Load the session for the selected scope
    const newSession = loadSession(scope);
    setSession(newSession);
    setCurrentScreen("review");
  }, []);

  const handleQuit = useCallback(() => {
    // Return to scope screen (or could exit the app)
    setCurrentScreen("scope");
    setSession(null);
  }, []);

  return (
    <ThemeProvider initialTheme="vesper">
      <LLMProvider>
        {currentScreen === "scope" && (
          <ScopeScreen onSelect={handleScopeSelect} />
        )}
        {currentScreen === "review" && session && (
          <ReviewScreen session={session} onQuit={handleQuit} />
        )}
      </LLMProvider>
    </ThemeProvider>
  );
}

const renderer = await createCliRenderer();
// Use createElement to avoid JSX type incompatibility with class component
createRoot(renderer).render(
  createElement(ErrorBoundary, null, createElement(App, null))
);
