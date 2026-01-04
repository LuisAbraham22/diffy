import { memo } from "react";
import type { DiffFile } from "../types";
import { useTheme, type ThemeColors } from "../theme";

interface FilesPaneProps {
  files: DiffFile[];
  selectedFileId: string | null;
}

interface FileItemProps {
  file: DiffFile;
  isSelected: boolean;
  theme: ThemeColors;
}

const FileItem = memo(function FileItem({ file, isSelected, theme }: FileItemProps) {
  const fileName = file.path.split("/").pop() ?? file.path;

  return (
    <text>
      <span fg={isSelected ? theme.secondary : theme.textDim}>
        {isSelected ? ">" : " "}{" "}
      </span>
      <span fg={isSelected ? theme.secondary : theme.text}>{fileName}</span>
      <span fg={theme.textDim}> </span>
      <span fg={theme.diffAdded}>+{file.additions}</span>
      <span fg={theme.textDim}>/</span>
      <span fg={theme.diffRemoved}>-{file.deletions}</span>
      {file.reviewed && <span fg={theme.success}> ok</span>}
    </text>
  );
});

export const FilesPane = memo(function FilesPane({ files, selectedFileId }: FilesPaneProps) {
  const { theme } = useTheme();

  if (files.length === 0) {
    return (
      <box flexDirection="column" padding={1}>
        <text>
          <span fg={theme.textMuted}>No files changed</span>
        </text>
      </box>
    );
  }

  return (
    <box flexDirection="column" padding={1}>
      {files.map((file) => (
        <FileItem
          key={file.id}
          file={file}
          isSelected={file.id === selectedFileId}
          theme={theme}
        />
      ))}
    </box>
  );
});
