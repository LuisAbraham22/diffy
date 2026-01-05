import type {
  ChatMessage,
  ChatOptions,
  ChatResult,
  DiffContext,
  StreamCallbacks,
} from "./types";

/**
 * Abstract interface for LLM interactions.
 * Implementations can use different providers (AI SDK, OpenAI, etc.)
 */
export interface LLMGateway {
  /**
   * Send a chat request and get a complete response.
   * @param messages - Conversation history
   * @param context - Optional diff context for grounding responses
   * @param options - Optional configuration
   * @returns The complete response
   */
  chat(
    messages: ChatMessage[],
    context?: DiffContext,
    options?: ChatOptions
  ): Promise<ChatResult>;

  /**
   * Send a chat request with streaming response.
   * @param messages - Conversation history
   * @param context - Optional diff context for grounding responses
   * @param callbacks - Streaming callbacks for tokens/completion/errors
   * @param options - Optional configuration
   */
  chatStream(
    messages: ChatMessage[],
    context?: DiffContext,
    callbacks?: StreamCallbacks,
    options?: ChatOptions
  ): Promise<void>;

  /**
   * Generate an explanation for a file's changes.
   * Convenience method that constructs the right prompt.
   * @param file - The diff file to explain
   * @param scope - The overall diff scope
   * @param callbacks - Optional streaming callbacks
   */
  explainFile(
    file: DiffContext["file"],
    scope?: DiffContext["scope"],
    callbacks?: StreamCallbacks
  ): Promise<string>;
}

/**
 * Default system prompt for diff explanations
 */
export const DEFAULT_SYSTEM_PROMPT = `You are a helpful code review assistant. You analyze diffs and explain code changes clearly and concisely.

When explaining changes:
1. Summarize what changed semantically (not just "lines added/removed")
2. Explain why the change might matter (behavior, performance, security)
3. Point out potential issues or edge cases
4. Keep responses focused and actionable

You have access to the diff context and should ground your responses in the actual code changes.`;

/**
 * Build the context message to prepend to conversations
 */
export function buildContextMessage(context: DiffContext): ChatMessage | null {
  const parts: string[] = [];

  if (context.scope) {
    parts.push(`## Diff Scope\n${context.scope.display}`);
  }

  if (context.fileSummary) {
    parts.push(`## Files Changed\n${context.fileSummary}`);
  }

  if (context.file) {
    parts.push(`## Current File: ${context.file.path}`);
    parts.push(`Status: ${context.file.status}`);
    parts.push(`Changes: +${context.file.additions}/-${context.file.deletions}`);

    if (context.file.rawDiff) {
      parts.push(`\n### Diff\n\`\`\`diff\n${context.file.rawDiff}\n\`\`\``);
    }
  } else if (context.rawDiff) {
    parts.push(`## Diff\n\`\`\`diff\n${context.rawDiff}\n\`\`\``);
  }

  if (parts.length === 0) {
    return null;
  }

  return {
    role: "user",
    content: `Here is the context for our conversation:\n\n${parts.join("\n\n")}`,
  };
}
