type LLMDebugListener = (line: string) => void;

const listeners = new Set<LLMDebugListener>();

export function addLLMDebugListener(listener: LLMDebugListener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function emitLLMDebug(line: string) {
  for (const listener of listeners) {
    listener(line);
  }
}
