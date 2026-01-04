import { TextAttributes, type SelectOption } from "@opentui/core";
import { useTheme } from "../theme";
import type { ScopeType } from "../types";

const SCOPE_OPTIONS: SelectOption[] = [
  { name: "Branch diff", description: "origin/main..HEAD", value: "branch" },
  { name: "Single commit", description: "HEAD", value: "commit" },
  { name: "Range", description: "HEAD~5..HEAD", value: "range" },
  { name: "Staged changes", description: "--cached", value: "staged" },
  { name: "Working tree", description: "HEAD", value: "working" },
];

interface ScopeScreenProps {
  onSelect?: (type: ScopeType, value: string) => void;
}

export function ScopeScreen({ onSelect }: ScopeScreenProps) {
  const { theme } = useTheme();

  return (
    <box flexDirection="column" alignItems="center" justifyContent="center" flexGrow={1}>
      <ascii-font font="block" text="DIFFY" color={theme.primary} />

      <box
        flexDirection="column"
        marginTop={2}
        paddingLeft={2}
        paddingRight={2}
        paddingTop={1}
        paddingBottom={1}
        border={true}
        borderColor={theme.border}
      >
        <text attributes={TextAttributes.BOLD} fg={theme.text}>Select scope:</text>
        <box height={1} />

        <select
          options={SCOPE_OPTIONS}
          focused={true}
          height={SCOPE_OPTIONS.length * 2}
          textColor={theme.textMuted}
          selectedTextColor={theme.secondary}
          selectedBackgroundColor={theme.selectedBg}
          descriptionColor={theme.textDim}
          selectedDescriptionColor={theme.textMuted}
          onSelect={(index, option) => {
            if (option) {
              onSelect?.(option.value as ScopeType, option.description ?? "");
            }
          }}
        />

        <box height={1} />
        <text fg={theme.textDim}>[Enter] start   [j/k] navigate</text>
      </box>
    </box>
  );
}
