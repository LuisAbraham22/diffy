import { memo } from "react";
import { TextAttributes } from "@opentui/core";
import { useTheme } from "../theme";
import { TextInput } from "./TextInput";
import { OpenCodeSpinner } from "./OpenCodeSpinner";
import type { ChatMessage } from "../llm/types";

interface ChatPaneProps {
  focused: boolean;
  messages: ChatMessage[];
  onSendMessage: (text: string) => void;
  isStreaming: boolean;
  debugLines?: string[];
}

export const ChatPane = memo(function ChatPane({ 
  focused, 
  messages, 
  onSendMessage, 
  isStreaming,
  debugLines = []
}: ChatPaneProps) {
  const { theme } = useTheme();
  const borderColor = focused ? theme.borderFocus : theme.border;
  const railColor = focused ? theme.primary : theme.border;
  const modelLabel = "Claude Sonnet 4";
  const spinnerWidth = 8;
  const idleDots = "⬝".repeat(spinnerWidth);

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
      {/* Chat History */}
      <box
        flexDirection="column"
        flexGrow={1}
        minHeight={0}
        overflow="hidden"
      >
        <scrollbox 
          flexGrow={1} 
          minHeight={0} 
          scrollY 
          focused={false}
          padding={1}
          stickyScroll
          stickyStart="bottom"
        >
          {messages.length === 0 ? (
            <box flexDirection="column">
              <text>
                <span fg={theme.textMuted}>Press </span>
                <span fg={theme.primary}>e</span>
                <span fg={theme.textMuted}> to explain the current file</span>
              </text>
              <box height={1} />
              <text>
                <span fg={theme.textMuted}>Press </span>
                <span fg={theme.primary}>c</span>
                <span fg={theme.textMuted}> to focus chat</span>
              </text>
              <box height={1} />
              <text>
                <span fg={theme.textDim}>Context includes:</span>
              </text>
              <text>
                <span fg={theme.textDim}> - Full diff scope</span>
              </text>
              <text>
                <span fg={theme.textDim}> - Selected file changes</span>
              </text>
            </box>
          ) : (
            <box flexDirection="column">
              {messages.map((msg, idx) => (
                <box key={idx} flexDirection="column" marginBottom={1}>
                  <text
                    fg={msg.role === "user" ? theme.secondary : theme.primary}
                    attributes={TextAttributes.BOLD}
                  >
                    {msg.role === "user" ? "You" : "Diffy"}
                  </text>
                  <text fg={theme.text}>{msg.content}</text>
                </box>
              ))}
              {debugLines.length > 0 && (
                <box flexDirection="column" marginTop={1}>
                  <text>
                    <span fg={theme.textDim}>-- debug --</span>
                  </text>
                  {debugLines.map((line, idx) => (
                    <text key={`debug-${idx}`}>
                      <span fg={theme.textDim}>{line}</span>
                    </text>
                  ))}
                </box>
              )}
            </box>
          )}
        </scrollbox>
      </box>

      {/* OpenCode-style input rail */}
      <box
        flexDirection="column"
        flexShrink={0}
        paddingLeft={1}
        paddingRight={1}
        paddingBottom={1}
        paddingTop={1}
      >
        <box flexDirection="row">
          <box flexDirection="column" flexShrink={0} marginRight={1}>
            <text>
              <span fg={railColor}>┃</span>
            </text>
            <text>
              <span fg={railColor}>┃</span>
            </text>
            <text>
              <span fg={railColor}>┃</span>
            </text>
          </box>
          <box flexDirection="column" flexGrow={1}>
            <TextInput
              focused={focused}
              onSubmit={onSendMessage}
              placeholder="Ask about this diff..."
            />
            <box height={1} />
            <text>
              <span fg={theme.textMuted}>{modelLabel}</span>
            </text>
          </box>
        </box>
        <box flexDirection="row">
          <box flexDirection="column" flexShrink={0} marginRight={1}>
            <text>
              <span fg={railColor}>╹</span>
            </text>
          </box>
          <box flexDirection="row" flexGrow={1}>
            {isStreaming ? (
              <OpenCodeSpinner width={spinnerWidth} intervalMs={40} />
            ) : (
              <text>
                <span fg={theme.textDim}>{idleDots}</span>
              </text>
            )}
            <box flexGrow={1} />
            {isStreaming && (
              <text>
                <span fg={theme.text}>esc</span>
                <span fg={theme.textMuted}> interrupt</span>
              </text>
            )}
          </box>
        </box>
      </box>
    </box>
  );
});
