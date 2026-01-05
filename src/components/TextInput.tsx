import { useState, useEffect } from "react";
import { useKeyboard } from "@opentui/react";
import { useTheme } from "../theme";

interface TextInputProps {
  /** Callback when user presses Enter */
  onSubmit: (value: string) => void;
  /** Whether the input is currently focused */
  focused?: boolean;
  /** Placeholder text when empty */
  placeholder?: string;
  /** Initial value */
  initialValue?: string;
  /** Whether to clear input after submit */
  clearOnSubmit?: boolean;
}

export function TextInput({
  onSubmit,
  focused = false,
  placeholder = "",
  initialValue = "",
  clearOnSubmit = true,
}: TextInputProps) {
  const { theme } = useTheme();
  const [value, setValue] = useState(initialValue);
  const [cursor, setCursor] = useState(initialValue.length);

  // Sync cursor if value changes externally
  useEffect(() => {
    if (value.length < cursor) {
      setCursor(value.length);
    }
  }, [value, cursor]);

  useKeyboard(
    (key) => {
      if (!focused) return;

      if (key.name === "return") {
        if (value.trim()) {
          onSubmit(value);
          if (clearOnSubmit) {
            setValue("");
            setCursor(0);
          }
        }
        return;
      }

      if (key.name === "backspace") {
        if (cursor > 0) {
          const newValue = value.slice(0, cursor - 1) + value.slice(cursor);
          setValue(newValue);
          setCursor(cursor - 1);
        }
        return;
      }

      if (key.name === "left") {
        if (cursor > 0) {
          setCursor(cursor - 1);
        }
        return;
      }

      if (key.name === "right") {
        if (cursor < value.length) {
          setCursor(cursor + 1);
        }
        return;
      }

      if (key.sequence && key.sequence.length === 1 && !key.ctrl && !key.meta) {
        // Insert character at cursor
        const newValue = value.slice(0, cursor) + key.sequence + value.slice(cursor);
        setValue(newValue);
        setCursor(cursor + 1);
      }
    },
    [focused, value, cursor, onSubmit, clearOnSubmit]
  );

  // Render text with cursor
  const renderText = () => {
    // If empty and NOT focused, show placeholder
    if (value.length === 0 && placeholder && !focused) {
      return (
        <text>
          <span fg={theme.textMuted}>{placeholder}</span>
        </text>
      );
    }

    const beforeCursor = value.slice(0, cursor);
    const atCursor = value[cursor] ?? " "; // Space if at end (or empty)
    const afterCursor = value.slice(cursor + 1);

    return (
      <text>
        <span fg={theme.text}>{beforeCursor}</span>
        {focused ? (
           <span bg={theme.text} fg={theme.border}>{atCursor}</span>
        ) : (
           <span fg={theme.text}>{atCursor}</span>
        )}
        <span fg={theme.text}>{afterCursor}</span>
      </text>
    );
  };

  return (
    <box>
      {renderText()}
    </box>
  );
}
