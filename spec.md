# Diffy — TUI Pair Reviewer (MVP Spec)

> **Goal (MVP):** a terminal-first “pair reviewer” that lets you pick a diff scope, navigate **files → hunks**, and press **`e`** to get an AI explanation of the current hunk **in the context of the overall diff**—with a right-side **chat** panel for follow-ups.

---

## 1) North Star

### What it is
A **review workbench** that makes diffs easier to understand by:
- giving you a **scope picker** (commit/range/branch/staged/paths)
- providing a fast **file + hunk navigator**
- enabling **context-aware explanations** of each hunk (`e`)
- supporting **conversation** about the diff while you review (chat panel)

### What it is not (MVP)
- Not a full PR comment publisher
- Not an editor replacement
- Not a “findings” triage tool (yet)
- Not a patch-application engine (yet)

---

## 2) MVP Workflow

1. **Launch** `diffy`
2. **Select scope** (e.g., `origin/main..HEAD`, `HEAD`, `--cached`, custom range)
3. Land in the **3-panel review view**:
   - Left: Files & hunks
   - Center: Diff viewer
   - Right: AI chat
4. **Navigate** file-to-file and hunk-to-hunk
5. Press **`e`** to **explain** the current hunk (appends to chat)
6. Ask follow-ups in chat:
   - “What changed semantically?”
   - “What are the risks / edge cases?”
   - “What tests should exist?”
   - “What might break downstream?”

---

## 3) UI Layout (3 panels)

### 3.1 Scope Picker (startup)
```text
┌────────────────────────── Scope ──────────────────────────┐
│ Select scope:                                                │
│  (*) Branch diff:   origin/main..HEAD                        │
│  ( ) Single commit: HEAD                                     │
│  ( ) Range:         HEAD~5..HEAD                             │
│  ( ) Staged only:   --cached                                 │
│  ( ) Path filter:   src/api/**                               │
│                                                             │
│ [Enter] start   [Tab] options   [/] custom git rev range     │
└─────────────────────────────────────────────────────────────┘
```

### 3.2 Main Review View (Files + Diff + Chat)
```text
┌──────────────────────────────────────────────────────────────────────────────┐
│ Diffy ▸ scope: origin/main..HEAD   file: src/api/auth.rs   hunk: 3/7     [?]  │
├───────────────────────┬─────────────────────────────────────┬────────────────┤
│ FILES (hunks)         │ DIFF (focused)                       │ AI CHAT        │
│                       │                                      │ (context-aware)│
│ > src/api/auth.rs     │ @@ -42,6 +48,18 @@                   │ Diffy:         │
│   ├─ hunk 1/7   (M)    │ + fn validate_token(token, refresh)  │ This hunk      │
│   ├─ hunk 2/7   (M)    │ +   …                                │ changes token  │
│   └─ hunk 3/7   (H)    │ - fn validate_token(token)           │ validation by  │
│                       │                                      │ adding optional│
│   src/db/migrate.rs   │ [n/p] hunk  [N/P] file  [j/k] scroll  │ refresh_token… │
│   ├─ hunk 1/3   (H)    │ [Enter] context  [e] explain  [c] chat│               │
│   └─ hunk 2/3   (M)    │ [/] search  [q] quit                 │ You:           │
│                       │                                      │ > could this   │
│   ui/settings.ts      │                                      │   allow reuse? │
│   └─ hunk 1/2   (L)    │                                      │               │
│                       │                                      │ Diffy:         │
│                       │                                      │ Potentially if │
│                       │                                      │ expiry is only │
│                       │                                      │ checked on…    │
├───────────────────────┴─────────────────────────────────────┴────────────────┤
│ STATUS: Tab pane | e=explain hunk | c=chat input | Esc=leave chat | ?=help     │
└──────────────────────────────────────────────────────────────────────────────┘
```

**Pane responsibilities**
- **Files pane (left):** choose file, choose hunk, see risk markers and progress.
- **Diff pane (center):** read the diff, navigate within and across hunks, toggle context.
- **Chat pane (right):** explanations + conversation; retains history across hunks.

---

## 4) Navigation & Interaction

### Modes
- **Browse mode (default):** keyboard navigation across panes and lists.
- **Chat mode:** focused input; Enter sends; Esc returns to browse mode.

### Keybindings (MVP)
**Global**
- `Tab` / `Shift+Tab` — switch pane focus
- `?` — help overlay
- `q` — quit

**Files pane**
- `j/k` — move selection
- `Enter` — select file/hunk (updates diff focus)
- `Space` — toggle “reviewed” on file/hunk (local progress marker)

**Diff pane**
- `j/k` — scroll diff
- `n/p` — next/prev hunk (within current file)
- `N/P` — next/prev file (preserving hunk index if possible)
- `Enter` — toggle extra context around current hunk
- `/` — search (within diff)

**Chat**
- `c` — enter chat input mode
- `Esc` — leave chat input mode
- `e` — explain current hunk (appends assistant message to chat)

---

## 5) Explain (`e`) Behavior

### The problem
“Explain this code” is rarely useful without knowing:
- what changed vs before
- what else changed in the file
- what the changeset is trying to do

### What `e` sends (context bundle)
When the user presses `e`, Diffy constructs a message with:

1. **Scope summary context**
   - commit range / branch diff identifiers
   - short high-level summary (generated or heuristic)

2. **Current file context**
   - file path
   - brief summary of file-level changes (generated or heuristic)

3. **Focused hunk**
   - unified diff for the selected hunk

4. **Neighbor context (optional)**
   - N lines of surrounding code (configurable: 10/30/60)

5. **User intent**
   - implied question: “Explain what changed and why it matters.”

### Desired output format (consistent)
The assistant response should be structured like:

1. **What changed (semantic)**
2. **Why it matters (risk/behavior)**
3. **Questions / edge cases to verify**
4. **Suggested tests**
5. **Optional: refactor suggestion** (only if high-signal)

---

## 6) Chat Panel Behavior

### What users ask
- “Does this change behavior or just refactor?”
- “Could this break X?”
- “What’s the invariant here?”
- “What test would catch regressions?”
- “What’s the safest fix?”

### Commands inside chat (optional in MVP, but easy wins)
- `/explain` — same as `e`
- `/summarize-file` — summarize current file changes
- `/summarize-scope` — summarize whole diff scope
- `/next` — suggest next hunk to review (heuristic: risk first)

---

## 7) Data Model (MVP)

### Entities
**Scope**
- `kind`: branch | commit | range | staged | custom
- `spec`: string (e.g., `origin/main..HEAD`, `HEAD~3..HEAD`, `--cached`)
- `paths`: optional list/glob filters

**FileEntry**
- `path`
- `stats`: lines added/removed
- `hunks`: list of Hunks
- `review_state`: unreviewed | reviewed (local only)

**Hunk**
- `index`, `count`
- `header` (e.g., `@@ -42,6 +48,18 @@`)
- `diff_text` (unified diff for hunk)
- `risk`: low | med | high (heuristic MVP)
- `fingerprint`: stable hash for caching explain responses

**ChatMessage**
- `role`: user | assistant | system
- `content`
- `timestamp`
- `context_ref`: (file, hunk_fingerprint, scope_hash)

**Session**
- `scope_hash`
- `files`
- `chat_history`
- `cache`: map(hunk_fingerprint → assistant explanation)

---

## 8) Heuristics (MVP)

### Risk scoring (simple)
Use lightweight heuristics to label hunks:
- paths containing `auth`, `crypto`, `payment`, `migration` → higher
- edits near error handling / boundaries (`unwrap`, `panic`, `try/catch`, `Result`) → higher
- large hunks or many touched lines → higher

This powers:
- `(H/M/L)` markers in Files pane
- optional “/next” recommendation

---

## 9) Persistence (nice-to-have, still MVP-friendly)

Store a local session file (e.g., `.diffy/session.json`) containing:
- scope spec + scope hash
- reviewed markers
- chat history
- cached `e` results per hunk fingerprint

This enables:
- resume after closing
- stable “explain” results unless diff changes

---

## 10) Build Plan (Milestones)

### Milestone 0 — Diff TUI foundation (no AI)
- Scope picker
- Parse git diff for scope
- Files pane with hunks + stats
- Diff pane with scroll + hunk navigation
- Search
- Local reviewed toggles

### Milestone 1 — Chat UI plumbing
- Right pane chat history
- Chat input mode (`c`, Enter, Esc)
- Context indicator (current file/hunk)

### Milestone 2 — Explain action
- Implement `e` to package context + request explanation
- Stream or append assistant response to chat
- Cache per hunk fingerprint

### Milestone 3 — Quality knobs
- Context window size toggle (10/30/60 lines)
- Brief vs deep explanation (`e` vs `E`)
- `/summarize-scope` and `/summarize-file`

---

## 11) Out of Scope (for MVP)
- Publishing PR comments to GitHub/GitLab
- Auto-patching and applying diffs
- Formal “Findings” triage and export
- Multi-agent review passes

---

## 12) Success Criteria (MVP)
A user can:
- pick a scope in <10 seconds
- navigate files/hunks quickly with the keyboard
- press `e` and receive a useful, contextual explanation
- ask follow-ups in chat and get answers grounded in the diff context
- finish a review with higher confidence and fewer “what is this doing?” moments
