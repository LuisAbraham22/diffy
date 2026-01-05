// Types
export type {
  MessageRole,
  ChatMessage,
  DiffContext,
  StreamCallbacks,
  ChatOptions,
  ChatResult,
} from "./types";

// Gateway interface
export type { LLMGateway } from "./gateway";
export { DEFAULT_SYSTEM_PROMPT, buildContextMessage } from "./gateway";

// AI SDK implementation
export { AISDKGateway, createAISDKGateway, type AISDKConfig } from "./ai-sdk";
