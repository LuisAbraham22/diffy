import { memo } from "react";
import { useTheme } from "../theme";

interface ChatPaneProps {
  focused: boolean;
}

export const ChatPane = memo(function ChatPane({ focused }: ChatPaneProps) {
  const { theme } = useTheme();
  const borderColor = focused ? theme.borderFocus : theme.border;

  return (
    <box
      flexDirection="column"
      flexGrow={1}
      minHeight={0}
      overflow="hidden"
      border
      borderStyle="rounded"
      borderColor={borderColor}
      title=" AI Chat "
    >
      <box flexDirection="column" padding={1} flexGrow={1}>
        {/* Placeholder message */}
        <text>
          <span fg={theme.textMuted}>Press </span>
          <span fg={theme.primary}>e</span>
          <span fg={theme.textMuted}> to explain the current file</span>
        </text>
        <box height={1} />
        <text>
          <span fg={theme.textMuted}>Press </span>
          <span fg={theme.primary}>c</span>
          <span fg={theme.textMuted}> to ask about this diff</span>
        </text>
        <box height={2} />

        {/* Hint about context */}
        <text>
          <span fg={theme.textDim}>The AI will have context about:</span>
        </text>
        <text>
          <span fg={theme.textDim}> - The full diff scope</span>
        </text>
        <text>
          <span fg={theme.textDim}> - The selected file's changes</span>
        </text>
      </box>

      {/* Input area placeholder */}
      <box
        paddingLeft={1}
        paddingRight={1}
        paddingBottom={1}
        flexShrink={0}
      >
        <text>
          <span fg={theme.textDim}>{">"} </span>
          <span fg={theme.textMuted}>Chat input will appear here...</span>
        </text>
      </box>
    </box>
  );
});
