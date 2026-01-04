export type Severity = 'low' | 'medium' | 'high';

export type ScopeType = 'branch' | 'commit' | 'range' | 'staged' | 'path' | 'working';

export interface Scope {
  type: ScopeType;
  value: string;
  display: string;
}

export interface DiffLine {
  type: 'add' | 'remove' | 'context';
  content: string;
  oldLineNumber?: number;
  newLineNumber?: number;
}

export interface DiffHunk {
  id: string;
  header: string;
  oldStart: number;
  oldCount: number;
  newStart: number;
  newCount: number;
  lines: DiffLine[];
}

export interface DiffFile {
  id: string;
  path: string;
  oldPath: string;
  status: 'added' | 'deleted' | 'modified' | 'renamed';
  additions: number;
  deletions: number;
  hunks: DiffHunk[];
  severity: Severity;
  reason: string;
  reviewed: boolean;
  summary?: string;
  /** Raw unified diff text for this file (for opentui diff component) */
  rawDiff: string;
}

export interface Finding {
  id: string;
  fileId: string;
  hunkId?: string;
  severity: Severity;
  title: string;
  description: string;
  createdAt: Date;
}

export interface Snapshot {
  commitSha: string;
  diffHash: string;
  timestamp: Date;
}

export interface Session {
  id: string;
  scope: Scope;
  snapshot: Snapshot;
  files: DiffFile[];
  findings: Finding[];
  notes: string[];
  createdAt: Date;
  updatedAt: Date;
}
