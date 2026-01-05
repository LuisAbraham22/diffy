import { generateText, streamText, type ModelMessage } from "ai";
import { appendFileSync, mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { anthropic } from "@ai-sdk/anthropic";
import type {
  ChatMessage,
  ChatOptions,
  ChatResult,
  DiffContext,
  StreamCallbacks,
} from "./types";
import {
  type LLMGateway,
  DEFAULT_SYSTEM_PROMPT,
  buildContextMessage,
} from "./gateway";
import { emitLLMDebug } from "./debug";

/**
 * Configuration for the AI SDK Gateway
 */
export interface AISDKConfig {
  /** Model to use (default: claude-sonnet-4-20250514) */
  model?: string;
  /** Default max output tokens (default: 1024) */
  maxOutputTokens?: number;
  /** Default temperature (default: 0.7) */
  temperature?: number;
}

const DEFAULT_CONFIG: Required<AISDKConfig> = {
  model: "claude-sonnet-4-20250514",
  maxOutputTokens: 1024,
  temperature: 0.7,
};

/**
 * LLM Gateway implementation using Vercel AI SDK with Anthropic
 */
export class AISDKGateway implements LLMGateway {
  private config: Required<AISDKConfig>;
  private debug: boolean;
  private logPath: string | null;

  constructor(config?: AISDKConfig) {
    this.config = { ...DEFAULT_CONFIG, ...config };
    this.debug =
      process.env.DIFFY_LLM_DEBUG === "1" ||
      process.env.DIFFY_LLM_DEBUG === "true";
    this.logPath =
      process.env.DIFFY_LLM_LOG ??
      (this.debug ? ".diffy/llm.log" : null);
  }

  private logDebug(message: string, details?: Record<string, unknown>) {
    if (!this.debug && !this.logPath) return;

    const line =
      `[${new Date().toISOString()}] ${message}` +
      (details ? ` ${JSON.stringify(details)}` : "");

    emitLLMDebug(line);

    if (this.debug) {
      console.log(line);
    }

    if (this.logPath) {
      try {
        mkdirSync(dirname(this.logPath), { recursive: true });
        appendFileSync(this.logPath, `${line}\n`);
      } catch (error) {
        if (this.debug) {
          console.log(`[diffy:llm] log write failed`, {
            error: error instanceof Error ? error.message : String(error),
          });
        }
      }
    }
  }

  /**
   * Convert our message format to AI SDK format
   */
  private toSDKMessages(
    messages: ChatMessage[],
    context?: DiffContext,
    systemPrompt?: string
  ): ModelMessage[] {
    const sdkMessages: ModelMessage[] = [];

    // Add context as first user message if provided
    if (context) {
      const contextMsg = buildContextMessage(context);
      if (contextMsg) {
        sdkMessages.push({
          role: contextMsg.role,
          content: contextMsg.content,
        });
        // Add assistant acknowledgment
        sdkMessages.push({
          role: "assistant",
          content: "I understand the context. How can I help you with this diff?",
        });
      }
    }

    // Add conversation messages
    for (const msg of messages) {
      sdkMessages.push({
        role: msg.role,
        content: msg.content,
      });
    }

    return sdkMessages;
  }

  async chat(
    messages: ChatMessage[],
    context?: DiffContext,
    options?: ChatOptions
  ): Promise<ChatResult> {
    this.logDebug("[diffy:llm] chat start", {
      model: this.config.model,
      messageCount: messages.length,
      hasAnthropicKey: Boolean(process.env.ANTHROPIC_API_KEY),
      hasContext: Boolean(context),
    });

    const sdkMessages = this.toSDKMessages(messages, context, options?.systemPrompt);

    try {
      const result = await generateText({
        model: anthropic(this.config.model),
        system: options?.systemPrompt ?? DEFAULT_SYSTEM_PROMPT,
        messages: sdkMessages,
        maxOutputTokens: options?.maxTokens ?? this.config.maxOutputTokens,
        temperature: options?.temperature ?? this.config.temperature,
        abortSignal: options?.signal,
      });

      this.logDebug("[diffy:llm] chat complete", {
        chars: result.text.length,
      });

      return {
        content: result.text,
        usage: result.usage
          ? {
              promptTokens: result.usage.inputTokens ?? 0,
              completionTokens: result.usage.outputTokens ?? 0,
              totalTokens:
                (result.usage.inputTokens ?? 0) + (result.usage.outputTokens ?? 0),
            }
          : undefined,
      };
    } catch (error) {
      this.logDebug("[diffy:llm] chat error", {
        error: error instanceof Error ? error.message : String(error),
      });
      throw error;
    }
  }

  async chatStream(
    messages: ChatMessage[],
    context?: DiffContext,
    callbacks?: StreamCallbacks,
    options?: ChatOptions
  ): Promise<void> {
    const sdkMessages = this.toSDKMessages(messages, context, options?.systemPrompt);
    const start = Date.now();

    try {
      this.logDebug("[diffy:llm] stream start", {
        model: this.config.model,
        messageCount: messages.length,
        hasAnthropicKey: Boolean(process.env.ANTHROPIC_API_KEY),
        hasContext: Boolean(context),
      });

      const result = streamText({
        model: anthropic(this.config.model),
        system: options?.systemPrompt ?? DEFAULT_SYSTEM_PROMPT,
        messages: sdkMessages,
        maxOutputTokens: options?.maxTokens ?? this.config.maxOutputTokens,
        temperature: options?.temperature ?? this.config.temperature,
        abortSignal: options?.signal,
        includeRawChunks: this.debug,
      });

      let fullResponse = "";
      let chunkCount = 0;
      let eventCount = 0;
      let finishReason: string | undefined;
      let rawFinishReason: string | undefined;
      let sawErrorEvent = false;

      for await (const part of result.fullStream) {
        eventCount += 1;
        if (eventCount === 1) {
          this.logDebug("[diffy:llm] stream first event", {
            ms: Date.now() - start,
            type: part.type,
          });
        }

        if (part.type === "text-delta") {
          fullResponse += part.text;
          if (chunkCount === 0) {
            this.logDebug("[diffy:llm] stream first chunk", {
              ms: Date.now() - start,
            });
          }
          chunkCount += 1;
          callbacks?.onToken?.(part.text);
        } else if (part.type === "error") {
          sawErrorEvent = true;
          const err = part.error instanceof Error ? part.error : new Error(String(part.error));
          this.logDebug("[diffy:llm] stream error event", {
            error: err.message,
          });
          callbacks?.onError?.(err);
        } else if (part.type === "finish-step") {
          finishReason = part.finishReason;
          rawFinishReason = part.rawFinishReason;
          this.logDebug("[diffy:llm] stream finish step", {
            finishReason,
            rawFinishReason,
            usage: part.usage,
            warnings: part.warnings,
            response: {
              id: part.response.id,
              modelId: part.response.modelId,
              headers: part.response.headers,
            },
          });
        } else if (part.type === "finish") {
          finishReason = part.finishReason;
          rawFinishReason = part.rawFinishReason;
          this.logDebug("[diffy:llm] stream finish", {
            finishReason,
            rawFinishReason,
            totalUsage: part.totalUsage,
          });
        }
      }

      this.logDebug("[diffy:llm] stream complete", {
        ms: Date.now() - start,
        chunks: chunkCount,
        events: eventCount,
        chars: fullResponse.length,
        finishReason,
        rawFinishReason,
        sawErrorEvent,
      });
      callbacks?.onComplete?.(fullResponse);
    } catch (error) {
      this.logDebug("[diffy:llm] stream error", {
        ms: Date.now() - start,
        error: error instanceof Error ? error.message : String(error),
      });
      callbacks?.onError?.(error instanceof Error ? error : new Error(String(error)));
    }
  }

  async explainFile(
    file: DiffContext["file"],
    scope?: DiffContext["scope"],
    callbacks?: StreamCallbacks
  ): Promise<string> {
    if (!file) {
      throw new Error("No file provided to explain");
    }

    const context: DiffContext = {
      scope,
      file,
    };

    const messages: ChatMessage[] = [
      {
        role: "user",
        content: `Please explain the changes in this file. What changed semantically, why might it matter, and are there any potential issues or edge cases to consider?`,
      },
    ];

    if (callbacks) {
      let response = "";
      await this.chatStream(messages, context, {
        onToken: callbacks.onToken,
        onComplete: (full) => {
          response = full;
          callbacks.onComplete?.(full);
        },
        onError: callbacks.onError,
      });
      return response;
    } else {
      const result = await this.chat(messages, context);
      return result.content;
    }
  }
}

/**
 * Create a new AI SDK Gateway instance
 */
export function createAISDKGateway(config?: AISDKConfig): LLMGateway {
  return new AISDKGateway(config);
}
