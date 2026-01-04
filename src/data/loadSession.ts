import { createHash } from "node:crypto";
import parseDiff from "parse-diff";
import type { DiffFile, DiffHunk, DiffLine, Scope, Session, Severity } from "../types";

type GitResult = { ok: true; stdout: string } | { ok: false; stderr: string; code: number };

const decode = (buf: Uint8Array) => new TextDecoder().decode(buf);

function runGit(args: string[]): GitResult {
  const proc = Bun.spawnSync(["git", ...args], { stdout: "pipe", stderr: "pipe" });
  const stdout = decode(proc.stdout);
  const stderr = decode(proc.stderr);
  if (proc.exitCode === 0) {
    return { ok: true, stdout };
  }
  return { ok: false, stderr, code: proc.exitCode ?? 1 };
}

function getUpstream(): string | null {
  const res = runGit(["rev-parse", "--abbrev-ref", "--symbolic-full-name", "@{u}"]);
  return res.ok ? res.stdout.trim() : null;
}

function getDefaultScope(): Scope {
  const upstream = getUpstream();
  if (upstream) {
    const range = `${upstream}..HEAD`;
    return { type: "branch", value: range, display: range };
  }

  const hasPrev = runGit(["rev-parse", "--verify", "HEAD~1"]);
  if (hasPrev.ok) {
    return { type: "range", value: "HEAD~1..HEAD", display: "HEAD~1..HEAD" };
  }

  return { type: "range", value: "HEAD", display: "HEAD (working tree)" };
}

function getHeadSha(): string {
  const res = runGit(["rev-parse", "HEAD"]);
  return res.ok ? res.stdout.trim() : "unknown";
}

function buildDiffArgs(scope: Scope): string[] {
  switch (scope.type) {
    case "branch":
      return ["diff", "--no-color", "--unified=3", scope.value];
    case "commit":
      return ["show", "--no-color", "--format=", scope.value];
    case "range":
      return ["diff", "--no-color", "--unified=3", scope.value];
    case "staged":
      return ["diff", "--no-color", "--unified=3", "--cached"];
    case "path":
      return ["diff", "--no-color", "--unified=3", "--", scope.value];
    case "working":
      // Compare working tree against HEAD
      return ["diff", "--no-color", "--unified=3", "HEAD"];
    default:
      throw new Error(`Unsupported scope type: ${scope.type}`);
  }
}

function computeSeverity(additions: number, deletions: number, path: string): Severity {
  // Higher severity for sensitive paths
  const sensitivePatterns = ["auth", "crypto", "payment", "migration", "security", "password", "token"];
  const isSensitive = sensitivePatterns.some((p) => path.toLowerCase().includes(p));

  const total = additions + deletions;

  if (isSensitive && total >= 10) return "high";
  if (total >= 200) return "high";
  if (isSensitive || total >= 50) return "medium";
  return "low";
}

function determineFileStatus(file: parseDiff.File): DiffFile["status"] {
  if (file.new === true && file.from === "/dev/null") return "added";
  if (file.deleted === true || file.to === "/dev/null") return "deleted";
  if (file.from !== file.to && file.from && file.to) return "renamed";
  return "modified";
}

function normalizePath(path: string | undefined): string {
  if (!path) return "unknown";
  // Remove a/ or b/ prefix commonly added by git diff
  if (path.startsWith("a/") || path.startsWith("b/")) {
    return path.slice(2);
  }
  if (path === "/dev/null") return "";
  return path;
}

function getLineNumber(change: parseDiff.Change, key: "ln1" | "ln2" | "ln"): number | undefined {
  if (key in change) {
    return (change as unknown as Record<string, number>)[key];
  }
  if ("ln" in change) {
    return (change as unknown as { ln: number }).ln;
  }
  return undefined;
}

/**
 * Split a unified diff into individual file diffs
 */
function splitDiffByFile(diffText: string): string[] {
  const fileDiffs: string[] = [];
  const lines = diffText.split("\n");
  let currentFileDiff: string[] = [];

  for (const line of lines) {
    if (line.startsWith("diff --git ")) {
      // Start of a new file diff
      if (currentFileDiff.length > 0) {
        fileDiffs.push(currentFileDiff.join("\n"));
      }
      currentFileDiff = [line];
    } else {
      currentFileDiff.push(line);
    }
  }

  // Push the last file diff
  if (currentFileDiff.length > 0) {
    fileDiffs.push(currentFileDiff.join("\n"));
  }

  return fileDiffs;
}

function convertParsedDiff(parsed: parseDiff.File[], rawFileDiffs: string[]): DiffFile[] {
  const files: DiffFile[] = [];

  for (let fileIndex = 0; fileIndex < parsed.length; fileIndex++) {
    const pf = parsed[fileIndex]!;
    const status = determineFileStatus(pf);

    const toPath = normalizePath(pf.to);
    const fromPath = normalizePath(pf.from);
    const path = status === "deleted" ? fromPath : toPath;

    const hunks: DiffHunk[] = [];

    for (let hunkIndex = 0; hunkIndex < pf.chunks.length; hunkIndex++) {
      const chunk = pf.chunks[hunkIndex]!;
      const lines: DiffLine[] = [];

      for (const change of chunk.changes) {
        let type: DiffLine["type"];
        if (change.type === "add") {
          type = "add";
        } else if (change.type === "del") {
          type = "remove";
        } else {
          type = "context";
        }

        const diffLine: DiffLine = {
          type,
          content: change.content.slice(1), // Remove the +/- prefix
          newLineNumber: (type === "add" || type === "context") ? getLineNumber(change, "ln2") : undefined,
          oldLineNumber: (type === "remove" || type === "context") ? getLineNumber(change, "ln1") : undefined,
        };

        lines.push(diffLine);
      }

      hunks.push({
        id: `file-${fileIndex + 1}-hunk-${hunkIndex + 1}`,
        header: chunk.content,
        oldStart: chunk.oldStart,
        oldCount: chunk.oldLines,
        newStart: chunk.newStart,
        newCount: chunk.newLines,
        lines,
      });
    }

    const additions = pf.additions;
    const deletions = pf.deletions;

    files.push({
      id: `file-${fileIndex + 1}`,
      path,
      oldPath: fromPath,
      status,
      additions,
      deletions,
      hunks,
      severity: computeSeverity(additions, deletions, path),
      reason: `${additions + deletions} lines changed`,
      reviewed: false,
      rawDiff: rawFileDiffs[fileIndex] ?? "",
    });
  }

  return files;
}

export function loadSession(scope?: Scope): Session {
  const now = new Date();
  const effectiveScope = scope ?? getDefaultScope();
  const headSha = getHeadSha();

  const args = buildDiffArgs(effectiveScope);
  const diffResult = runGit(args);

  if (!diffResult.ok) {
    return {
      id: `session-${now.getTime()}`,
      scope: effectiveScope,
      snapshot: {
        commitSha: headSha,
        diffHash: "error",
        timestamp: now,
      },
      files: [],
      findings: [],
      notes: [`Diff load failed: ${diffResult.stderr.trim()}`],
      createdAt: now,
      updatedAt: now,
    };
  }

  const diffText = diffResult.stdout;
  const diffHash = createHash("sha256").update(diffText).digest("hex");

  // Use parse-diff to parse the unified diff
  const parsed = parseDiff(diffText);
  const rawFileDiffs = splitDiffByFile(diffText);
  const files = convertParsedDiff(parsed, rawFileDiffs);

  return {
    id: `session-${now.getTime()}`,
    scope: effectiveScope,
    snapshot: {
      commitSha: headSha,
      diffHash,
      timestamp: now,
    },
    files,
    findings: [],
    notes: [],
    createdAt: now,
    updatedAt: now,
  };
}
