import { createContext, useContext, useMemo, type ReactNode } from "react";
import type { LLMGateway } from "./gateway";
import { createAISDKGateway, type AISDKConfig } from "./ai-sdk";

/**
 * Context for LLM Gateway dependency injection
 */
const LLMContext = createContext<LLMGateway | null>(null);

interface LLMProviderProps {
  children: ReactNode;
  /** Optional custom gateway instance (for testing/alternative implementations) */
  gateway?: LLMGateway;
  /** Config for default AI SDK gateway (ignored if gateway is provided) */
  config?: AISDKConfig;
}

/**
 * Provider that injects the LLM gateway into the component tree.
 * Components use `useLLM()` to access the gateway without knowing the implementation.
 */
export function LLMProvider({ children, gateway, config }: LLMProviderProps) {
  const llm = useMemo(() => {
    // Use provided gateway or create default AI SDK gateway
    return gateway ?? createAISDKGateway(config);
  }, [gateway, config]);

  return <LLMContext.Provider value={llm}>{children}</LLMContext.Provider>;
}

/**
 * Hook to access the LLM gateway.
 * Components code against the LLMGateway interface, not the implementation.
 *
 * @example
 * function ChatPane() {
 *   const llm = useLLM();
 *
 *   const explain = () => {
 *     llm.explainFile(file, scope, {
 *       onToken: (t) => appendResponse(t),
 *     });
 *   };
 * }
 */
export function useLLM(): LLMGateway {
  const context = useContext(LLMContext);
  if (!context) {
    throw new Error("useLLM must be used within an LLMProvider");
  }
  return context;
}

/**
 * Optional hook that returns null if no provider (for optional LLM features)
 */
export function useLLMOptional(): LLMGateway | null {
  return useContext(LLMContext);
}
