import { memo } from "react";
import { useTheme } from "../theme";

interface StatusBarProps {
  scope: string;
  currentFile?: string;
  reviewedCount: number;
  totalFiles: number;
}

export const StatusBar = memo(function StatusBar({
  scope,
  currentFile,
  reviewedCount,
  totalFiles,
}: StatusBarProps) {
  const { theme } = useTheme();

  return (
    <box flexDirection="row" paddingLeft={1} paddingRight={1} height={1} flexShrink={0}>
      <text>
        <span fg={theme.primary}>Diffy</span>
        <span fg={theme.textDim}> | </span>
        <span fg={theme.textMuted}>scope: </span>
        <span fg={theme.text}>{scope}</span>
        {currentFile && (
          <>
            <span fg={theme.textDim}> | </span>
            <span fg={theme.text}>{currentFile}</span>
          </>
        )}
        <span fg={theme.textDim}> | </span>
        <span fg={theme.textMuted}>
          {reviewedCount}/{totalFiles} reviewed
        </span>
      </text>
    </box>
  );
});
