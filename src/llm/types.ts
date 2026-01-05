import type { DiffFile, Scope } from "../types";

/**
 * Chat message roles
 */
export type MessageRole = "user" | "assistant" | "system";

/**
 * A single message in the chat conversation
 */
export interface ChatMessage {
  role: MessageRole;
  content: string;
}

/**
 * Context provided to the LLM for diff-aware responses
 */
export interface DiffContext {
  /** The full scope of the diff (e.g., "origin/main..HEAD") */
  scope?: Scope;
  /** The currently selected file with its diff */
  file?: DiffFile;
  /** Raw diff text (if different from file.rawDiff) */
  rawDiff?: string;
  /** Summary of all files in the diff */
  fileSummary?: string;
}

/**
 * Callbacks for streaming responses
 */
export interface StreamCallbacks {
  /** Called for each token/chunk received */
  onToken?: (token: string) => void;
  /** Called when streaming is complete with full response */
  onComplete?: (fullResponse: string) => void;
  /** Called if an error occurs during streaming */
  onError?: (error: Error) => void;
}

/**
 * Options for chat requests
 */
export interface ChatOptions {
  /** Maximum tokens in the response */
  maxTokens?: number;
  /** Temperature for response randomness (0-1) */
  temperature?: number;
  /** System prompt override */
  systemPrompt?: string;
  /** Abort signal for cancellation */
  signal?: AbortSignal;
}

/**
 * Result from a non-streaming chat request
 */
export interface ChatResult {
  content: string;
  usage?: {
    promptTokens: number;
    completionTokens: number;
    totalTokens: number;
  };
}
