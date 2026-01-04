import { memo } from "react";
import type { DiffFile } from "../types";
import { useTheme } from "../theme";

interface DiffPaneProps {
  file: DiffFile | null;
  focused: boolean;
}

const FILETYPE_MAP: Record<string, string> = {
  ts: "typescript",
  tsx: "typescript",
  js: "javascript",
  jsx: "javascript",
  rs: "rust",
  py: "python",
  go: "go",
  rb: "ruby",
  java: "java",
  c: "c",
  cpp: "cpp",
  h: "c",
  hpp: "cpp",
  cs: "csharp",
  md: "markdown",
  json: "json",
  yaml: "yaml",
  yml: "yaml",
  toml: "toml",
  sh: "bash",
  bash: "bash",
  zsh: "bash",
};

export const DiffPane = memo(function DiffPane({ file, focused }: DiffPaneProps) {
  const { theme } = useTheme();
  const borderColor = focused ? theme.borderFocus : theme.border;

  if (!file) {
    return (
      <box
        flexDirection="column"
        flexGrow={1}
        minHeight={0}
        overflow="hidden"
        border
        borderStyle="rounded"
        borderColor={borderColor}
        title=" Diff "
      >
        <box padding={1} flexGrow={1} minHeight={0}>
          <text>
            <span fg={theme.textMuted}>Select a file to view diff</span>
          </text>
        </box>
      </box>
    );
  }

  if (!file.rawDiff || file.hunks.length === 0) {
    return (
      <box
        flexDirection="column"
        flexGrow={1}
        minHeight={0}
        overflow="hidden"
        border
        borderStyle="rounded"
        borderColor={borderColor}
        title=" Diff "
      >
        <box paddingLeft={1} paddingTop={1}>
          <text>
            <span fg={theme.secondary}>{file.path}</span>
            <span fg={theme.textDim}> ({file.status})</span>
          </text>
        </box>
        <box padding={1} flexGrow={1} minHeight={0}>
          <text>
            <span fg={theme.textMuted}>
              {file.summary ?? "No diff content (binary file or empty)"}
            </span>
          </text>
        </box>
      </box>
    );
  }

  // Detect filetype from path for syntax highlighting
  const ext = file.path.split(".").pop()?.toLowerCase();
  const filetype = ext ? FILETYPE_MAP[ext] : undefined;

  return (
    <box
      flexDirection="column"
      flexGrow={1}
      minHeight={0}
      overflow="hidden"
      border
      borderStyle="rounded"
      borderColor={borderColor}
      title=" Diff "
    >
      {/* File path header */}
      <box paddingLeft={1} paddingTop={1} flexShrink={0}>
        <text>
          <span fg={theme.secondary}>{file.path}</span>
          <span fg={theme.textDim}> ({file.status})</span>
          <span fg={theme.textMuted}> </span>
          <span fg={theme.diffAdded}>+{file.additions}</span>
          <span fg={theme.textDim}>/</span>
          <span fg={theme.diffRemoved}>-{file.deletions}</span>
        </text>
      </box>

      {/* Diff content - scrollbox handles j/k when focused */}
      <scrollbox
        flexGrow={1}
        minHeight={0}
        scrollY
        focused={focused}
        padding={1}
      >
        <diff
          diff={file.rawDiff}
          view="unified"
          filetype={filetype}
          showLineNumbers={true}
          fg={theme.text}
          addedBg={theme.diffAddedBg}
          removedBg={theme.diffRemovedBg}
          contextBg="transparent"
          addedSignColor={theme.diffAdded}
          removedSignColor={theme.diffRemoved}
          lineNumberFg={theme.textDim}
          flexGrow={1}
        />
      </scrollbox>
    </box>
  );
});
