// Storage primitive behind the repository: versioned records with all-or-nothing conditional commits.
export type EntityName = 'decision' | 'experiment' | 'finding' | 'agent-task' | 'audit' | 'installation';

/** Fields Forge indexes. `data` holds the full validated record. */
export interface Row { version: number; group: string; sort: string; data: Record<string, unknown> }

/** `expect` is the version being replaced; null means the record must not exist yet. */
export interface Write { entity: EntityName; key: string; row: Row; expect: number | null }

export class ConflictError extends Error {}

export interface Backend {
  get(entity: EntityName, key: string): Promise<Row | null>;
  /** Applies every write or none. Throws ConflictError when any expectation fails. */
  commit(writes: Write[]): Promise<void>;
  /** Rows in a group, newest sort value first. */
  list(entity: EntityName, group: string, limit: number): Promise<Row[]>;
  /** Pre-Milestone 2 drafts, stored as plain values. */
  legacyDraft(issueId: string): Promise<unknown>;
  dropLegacyDraft(issueId: string): Promise<void>;
}
