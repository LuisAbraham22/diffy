import { useState, useMemo, useEffect, useCallback, useRef } from "react";
import { useKeyboard, useTerminalDimensions } from "@opentui/react";
import { useTheme } from "../theme";
import { clampIndex } from "../utils";
import { StatusBar } from "./StatusBar";
import { KeybindBar } from "./KeybindBar";
import { FilesPane } from "./FilesPane";
import { DiffPane } from "./DiffPane";
import { ChatPane } from "./ChatPane";
import { useLLM } from "../llm/context";
import { DEFAULT_SYSTEM_PROMPT } from "../llm/gateway";
import { addLLMDebugListener } from "../llm/debug";
import type { Session, DiffFile } from "../types";
import type { ChatMessage } from "../llm/types";

type FocusPane = "files" | "diff" | "chat";

// Breakpoint for switching between wide (3-column) and narrow (stacked) layout
const WIDE_LAYOUT_MIN_COLS = 140;

interface ReviewScreenProps {
  session: Session;
  onQuit: () => void;
}

const buildFileSummary = (files: DiffFile[]): string => {
  if (files.length === 0) return "";
  return files
    .map((file) => {
      const status = file.status.toUpperCase();
      const severity = file.severity.toUpperCase();
      return `${file.path} (${status}) +${file.additions}/-${file.deletions} [${severity}]`;
    })
    .join("\n");
};

const formatLLMError = (error: unknown): string => {
  const detail = error instanceof Error ? error.message : String(error);
  return `LLM request failed: ${detail}`;
};

const EXPLAIN_SYSTEM_PROMPT = [
  DEFAULT_SYSTEM_PROMPT,
  "",
  "When the user asks to explain a file, format your response as:",
  "1. What changed (semantic)",
  "2. Why it matters (risk/behavior)",
  "3. Questions / edge cases to verify",
  "4. Suggested tests",
  "5. Optional: refactor suggestion (only if high-signal)",
].join("\n");

export function ReviewScreen({ session: initialSession, onQuit }: ReviewScreenProps) {
  const { theme } = useTheme();
  const { width } = useTerminalDimensions();
  const llm = useLLM();
  const isWideLayout = width >= WIDE_LAYOUT_MIN_COLS;

  // Note: session state is intentionally not synced with initialSession prop changes.
  // The initial session is captured once; subsequent updates (e.g., reviewed toggles) are local.
  const [session, setSession] = useState<Session>(initialSession);
  const [focusPane, setFocusPane] = useState<FocusPane>("files");
  const [selectedFileIndex, setSelectedFileIndex] = useState(0);
  
  // Chat state
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [isStreaming, setIsStreaming] = useState(false);
  const [debugLines, setDebugLines] = useState<string[]>([]);
  const streamBufferRef = useRef("");
  const streamFlushTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const streamHadErrorRef = useRef(false);

  const fileCount = session.files.length;
  const selectedFile: DiffFile | null = session.files[selectedFileIndex] ?? null;
  const selectedFileId = selectedFile?.id ?? null;
  const fileSummary = useMemo(() => buildFileSummary(session.files), [session.files]);

  const reviewedCount = useMemo(
    () => session.files.filter((f) => f.reviewed).length,
    [session.files]
  );

  const flushAssistantBuffer = useCallback(() => {
    const buffer = streamBufferRef.current;
    if (!buffer) return;
    streamBufferRef.current = "";

    setMessages((prev) => {
      const last = prev[prev.length - 1];
      if (last && last.role === "assistant") {
        return [...prev.slice(0, -1), { ...last, content: last.content + buffer }];
      }
      return [...prev, { role: "assistant", content: buffer }];
    });
  }, []);

  const appendAssistantToken = useCallback((token: string) => {
    streamBufferRef.current += token;
    if (streamFlushTimerRef.current) return;

    streamFlushTimerRef.current = setTimeout(() => {
      streamFlushTimerRef.current = null;
      flushAssistantBuffer();
    }, 16);
  }, [flushAssistantBuffer]);

  const finalizeAssistantError = useCallback((error: unknown) => {
    flushAssistantBuffer();
    const errorMessage = formatLLMError(error);
    setMessages((prev) => {
      const last = prev[prev.length - 1];
      if (last && last.role === "assistant") {
        const nextContent = last.content
          ? `${last.content}\n\n${errorMessage}`
          : errorMessage;
        return [...prev.slice(0, -1), { ...last, content: nextContent }];
      }
      return [...prev, { role: "assistant", content: errorMessage }];
    });
  }, [flushAssistantBuffer]);

  // Clamp file index when file count changes
  useEffect(() => {
    setSelectedFileIndex((prev) => clampIndex(prev, fileCount));
  }, [fileCount]);

  useEffect(() => {
    return () => {
      if (streamFlushTimerRef.current) {
        clearTimeout(streamFlushTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    const unsubscribe = addLLMDebugListener((line) => {
      setDebugLines((prev) => {
        const next = [...prev, line];
        return next.length > 200 ? next.slice(next.length - 200) : next;
      });
    });

    return () => {
      unsubscribe();
    };
  }, []);

  // Toggle reviewed status for current file
  const toggleReviewed = useCallback(() => {
    if (fileCount > 0) {
      setSession((prev) => ({
        ...prev,
        files: prev.files.map((file, idx) =>
          idx === selectedFileIndex ? { ...file, reviewed: !file.reviewed } : file
        ),
      }));
    }
  }, [fileCount, selectedFileIndex]);

  // Navigate to next/prev file
  const nextFile = useCallback(() => {
    if (fileCount > 0) {
      setSelectedFileIndex((prev) => clampIndex(prev + 1, fileCount));
    }
  }, [fileCount]);

  const prevFile = useCallback(() => {
    if (fileCount > 0) {
      setSelectedFileIndex((prev) => clampIndex(prev - 1, fileCount));
    }
  }, [fileCount]);

  // Chat handlers
  const handleSendMessage = useCallback(async (text: string) => {
    if (!text.trim() || isStreaming) return;

    const userMsg: ChatMessage = { role: "user", content: text };
    setMessages((prev) => [...prev, userMsg, { role: "assistant", content: "" }]);
    if (streamFlushTimerRef.current) {
      clearTimeout(streamFlushTimerRef.current);
      streamFlushTimerRef.current = null;
    }
    streamBufferRef.current = "";
    streamHadErrorRef.current = false;
    setIsStreaming(true);

    try {
      const context = {
        scope: session.scope,
        file: selectedFile || undefined,
        fileSummary,
      };

      await llm.chatStream(
        [...messages, userMsg],
        context,
        {
          onToken: appendAssistantToken,
          onComplete: (full) => {
            flushAssistantBuffer();
            setIsStreaming(false);
            if (!full.trim() && !streamHadErrorRef.current) {
              finalizeAssistantError(
                new Error("LLM returned an empty response. Check API key and network.")
              );
            }
          },
          onError: (err) => {
            console.error(err);
            streamHadErrorRef.current = true;
            finalizeAssistantError(err);
            setIsStreaming(false);
          }
        }
      );
    } catch (err) {
      console.error(err);
      finalizeAssistantError(err);
      setIsStreaming(false);
    }
  }, [messages, isStreaming, llm, session.scope, selectedFile, fileSummary, appendAssistantToken, finalizeAssistantError, flushAssistantBuffer]);

  const handleExplain = useCallback(async () => {
    if (isStreaming || !selectedFile) return;

    setIsStreaming(true);
    setFocusPane("chat");

    // Add user message indicating request
    const userMsg: ChatMessage = { role: "user", content: "Explain this file's changes." };
    setMessages((prev) => [...prev, userMsg, { role: "assistant", content: "" }]);
    if (streamFlushTimerRef.current) {
      clearTimeout(streamFlushTimerRef.current);
      streamFlushTimerRef.current = null;
    }
    streamBufferRef.current = "";
    streamHadErrorRef.current = false;

    try {
      const context = {
        scope: session.scope,
        file: selectedFile,
        fileSummary,
      };

      await llm.chatStream(
        [...messages, userMsg],
        context,
        {
          onToken: appendAssistantToken,
          onComplete: (full) => {
            flushAssistantBuffer();
            setIsStreaming(false);
            if (!full.trim() && !streamHadErrorRef.current) {
              finalizeAssistantError(
                new Error("LLM returned an empty response. Check API key and network.")
              );
            }
          },
          onError: (err) => {
            console.error(err);
            streamHadErrorRef.current = true;
            finalizeAssistantError(err);
            setIsStreaming(false);
          }
        },
        {
          systemPrompt: EXPLAIN_SYSTEM_PROMPT,
        }
      );
    } catch (err) {
      console.error(err);
      finalizeAssistantError(err);
      setIsStreaming(false);
    }
  }, [isStreaming, selectedFile, session.scope, fileSummary, llm, messages, appendAssistantToken, finalizeAssistantError, flushAssistantBuffer]);

  // Keyboard handler
  useKeyboard((key) => {
    // Force Quit on Ctrl+C
    if (key.ctrl && key.name === "c") {
      onQuit();
      return;
    }

    // Quit with q (only if not in chat)
    if (key.sequence === "q" && focusPane !== "chat") {
      onQuit();
      return;
    }


    // Pane switching with Tab / Shift+Tab
    if (key.name === "tab") {
      if (key.shift) {
        setFocusPane((prev) => {
          if (prev === "files") return "chat";
          if (prev === "chat") return "diff";
          return "files";
        });
      } else {
        setFocusPane((prev) => {
          if (prev === "files") return "diff";
          if (prev === "diff") return "chat";
          return "files";
        });
      }
      return;
    }
    
    // Focus Chat directly
    if (key.sequence === "c" && focusPane !== "chat") {
      setFocusPane("chat");
      return;
    }

    // Leave Chat
    if (key.name === "escape" && focusPane === "chat") {
      setFocusPane("files"); // Return to files or diff? Defaulting to files for now.
      return;
    }

    // Explain (Global if not in chat input, or maybe just global?)
    // If in chat, 'e' is just a letter. So only if not in chat.
    if (key.sequence === "e" && focusPane !== "chat") {
      handleExplain();
      return;
    }

    // Global keybinds (only if not typing in chat)
    if (focusPane !== "chat") {
      if (key.sequence === " ") {
        toggleReviewed();
        return;
      }
    }

    // Navigation based on focus pane
    if (focusPane === "files") {
      if (key.sequence === "j" || key.name === "down") {
        nextFile();
      } else if (key.sequence === "k" || key.name === "up") {
        prevFile();
      } else if (key.name === "return") {
        // Enter focuses diff pane
        setFocusPane("diff");
      }
    } else if (focusPane === "diff") {
      // j/k scrolling is handled by the focused scrollbox in DiffPane
      // n/p navigate files
      if (key.sequence === "n") {
        nextFile();
      } else if (key.sequence === "p") {
        prevFile();
      }
    } else if (focusPane === "chat") {
      // Chat pane navigation is handled by ChatPane/TextInput
    }
  });

  return (
    <box flexDirection="column" flexGrow={1} height="100%" minHeight={0}>
      {/* Top status bar */}
      <StatusBar
        scope={session.scope.display}
        currentFile={selectedFile?.path}
        reviewedCount={reviewedCount}
        totalFiles={fileCount}
      />

      {isWideLayout ? (
        /* Wide layout: 3 columns - files | diff | chat */
        <box flexDirection="row" flexGrow={1} minHeight={0}>
          {/* Left: Files pane - compact, just for navigation */}
          <box
            flexGrow={0.8}
            flexBasis={0}
            minHeight={0}
            overflow="hidden"
            border
            borderStyle="rounded"
            borderColor={focusPane === "files" ? theme.borderFocus : theme.border}
            title=" Files "
          >
            <scrollbox flexGrow={1} minHeight={0} scrollY focused={false}>
              <FilesPane
                files={session.files}
                selectedFileId={selectedFileId}
              />
            </scrollbox>
          </box>

          {/* Center: Diff pane - primary content */}
          <box flexGrow={3} flexBasis={0} minHeight={0} overflow="hidden">
            <DiffPane
              file={selectedFile}
              focused={focusPane === "diff"}
            />
          </box>

          {/* Right: Chat pane - needs room for AI responses */}
          <box flexGrow={1.5} flexBasis={0} minHeight={0} overflow="hidden">
            <ChatPane 
              focused={focusPane === "chat"} 
              messages={messages}
              onSendMessage={handleSendMessage}
              isStreaming={isStreaming}
              debugLines={debugLines}
            />
          </box>
        </box>
      ) : (
        /* Narrow layout: stacked - files sidebar + diff on top, chat on bottom */
        <box flexDirection="row" flexGrow={1}>
          {/* Left: Narrow files sidebar - fixed width */}
          <box
            minWidth={24}
            maxWidth={24}
            flexGrow={0}
            flexShrink={0}
            overflow="hidden"
            border
            borderStyle="rounded"
            borderColor={focusPane === "files" ? theme.borderFocus : theme.border}
            title=" Files "
          >
            <scrollbox flexGrow={1} scrollY focused={false}>
              <FilesPane
                files={session.files}
                selectedFileId={selectedFileId}
              />
            </scrollbox>
          </box>

          {/* Right: Stacked diff and chat */}
          <box flexDirection="column" flexGrow={1}>
            {/* Top: Diff pane */}
            <box flexGrow={1} flexBasis={0} overflow="hidden">
              <DiffPane
                file={selectedFile}
                focused={focusPane === "diff"}
              />
            </box>

            {/* Bottom: Chat pane */}
            <box flexGrow={1} flexBasis={0} overflow="hidden">
              <ChatPane 
                focused={focusPane === "chat"} 
                messages={messages}
                onSendMessage={handleSendMessage}
                isStreaming={isStreaming}
                debugLines={debugLines}
              />
            </box>
          </box>
        </box>
      )}

      {/* Bottom keybind bar */}
      <KeybindBar focusPane={focusPane} />
    </box>
  );
}
