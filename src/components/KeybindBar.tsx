import { memo } from "react";
import { useTheme } from "../theme";

interface KeybindBarProps {
  focusPane: "files" | "diff" | "chat";
}

export const KeybindBar = memo(function KeybindBar({ focusPane }: KeybindBarProps) {
  const { theme } = useTheme();

  return (
    <box flexDirection="row" paddingLeft={1} paddingRight={1} height={1} flexShrink={0}>
      <text>
        <span fg={theme.secondary}>tab</span>
        <span fg={theme.textMuted}> pane  </span>
        {focusPane === "files" && (
          <>
            <span fg={theme.secondary}>j/k</span>
            <span fg={theme.textMuted}> select  </span>
            <span fg={theme.secondary}>enter</span>
            <span fg={theme.textMuted}> view  </span>
          </>
        )}
        {focusPane === "diff" && (
          <>
            <span fg={theme.secondary}>j/k</span>
            <span fg={theme.textMuted}> scroll  </span>
            <span fg={theme.secondary}>n/p</span>
            <span fg={theme.textMuted}> file  </span>
          </>
        )}
        {focusPane === "chat" && (
          <>
            <span fg={theme.secondary}>e</span>
            <span fg={theme.textMuted}> explain  </span>
            <span fg={theme.secondary}>c</span>
            <span fg={theme.textMuted}> chat  </span>
          </>
        )}
        <span fg={theme.secondary}>space</span>
        <span fg={theme.textMuted}> reviewed  </span>
        <span fg={theme.secondary}>q</span>
        <span fg={theme.textMuted}> quit</span>
      </text>
    </box>
  );
});
