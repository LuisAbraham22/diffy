import { useState, useMemo, useEffect, useCallback } from "react";
import { useKeyboard, useTerminalDimensions } from "@opentui/react";
import { useTheme } from "../theme";
import { clampIndex } from "../utils";
import { StatusBar } from "./StatusBar";
import { KeybindBar } from "./KeybindBar";
import { FilesPane } from "./FilesPane";
import { DiffPane } from "./DiffPane";
import { ChatPane } from "./ChatPane";
import type { Session, DiffFile } from "../types";

type FocusPane = "files" | "diff" | "chat";

// Breakpoint for switching between wide (3-column) and narrow (stacked) layout
const WIDE_LAYOUT_MIN_COLS = 140;

interface ReviewScreenProps {
  session: Session;
  onQuit: () => void;
}

export function ReviewScreen({ session: initialSession, onQuit }: ReviewScreenProps) {
  const { theme } = useTheme();
  const { width } = useTerminalDimensions();
  const isWideLayout = width >= WIDE_LAYOUT_MIN_COLS;

  // Note: session state is intentionally not synced with initialSession prop changes.
  // The initial session is captured once; subsequent updates (e.g., reviewed toggles) are local.
  const [session, setSession] = useState<Session>(initialSession);
  const [focusPane, setFocusPane] = useState<FocusPane>("files");
  const [selectedFileIndex, setSelectedFileIndex] = useState(0);

  const fileCount = session.files.length;
  const selectedFile: DiffFile | null = session.files[selectedFileIndex] ?? null;
  const selectedFileId = selectedFile?.id ?? null;

  const reviewedCount = useMemo(
    () => session.files.filter((f) => f.reviewed).length,
    [session.files]
  );

  // Clamp file index when file count changes
  useEffect(() => {
    setSelectedFileIndex((prev) => clampIndex(prev, fileCount));
  }, [fileCount]);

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

  // Keyboard handler
  useKeyboard((key) => {
    // Quit
    if (key.sequence === "q") {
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

    // Global keybinds
    if (key.sequence === " ") {
      toggleReviewed();
      return;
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
      // Chat pane navigation (placeholder for now)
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
            <ChatPane focused={focusPane === "chat"} />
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
              <ChatPane focused={focusPane === "chat"} />
            </box>
          </box>
        </box>
      )}

      {/* Bottom keybind bar */}
      <KeybindBar focusPane={focusPane} />
    </box>
  );
}
