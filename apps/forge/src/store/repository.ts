// Repository: the only way application code reads or writes records.
import type { z } from 'zod';
import * as model from '../domain/types';
import { ConflictError, type Backend, type EntityName, type Row, type Write } from './backend';
import { migrate } from './migrations';

export class ValidationError extends Error {}

type Schemas = {
  decision: typeof model.decision; experiment: typeof model.experiment; finding: typeof model.finding;
  'agent-task': typeof model.agentTask; audit: typeof model.audit; installation: typeof model.installation;
};
const schemas: Schemas = {
  decision: model.decision, experiment: model.experiment, finding: model.finding,
  'agent-task': model.agentTask, audit: model.audit, installation: model.installation,
};
type Rec<E extends EntityName> = z.infer<Schemas[E]>;

/** How each entity is grouped and sorted for lookups. */
const index: { [E in EntityName]: (r: Rec<E>) => [group: string, sort: string] } = {
  decision: (r) => ['all', r.updatedAt],
  experiment: (r) => [r.decisionId, r.updatedAt],
  finding: (r) => ['all', r.observedAt],
  'agent-task': (r) => [r.decisionId, r.updatedAt],
  audit: (r) => [r.decisionId, r.at],
  installation: (r) => ['all', r.createdAt],
};

export interface Request { id: string; actor: string; action: string; at: string; decisionId: string }
/** A change to one record. Its `version` must be the version that was read, or 0 for a new record. */
export type Change = { [E in EntityName]: { entity: E; record: Omit<Rec<E>, 'version'> & { version: number } } }[EntityName];

export class Repository {
  constructor(private readonly backend: Backend) {}

  private parse<E extends EntityName>(entity: E, raw: unknown): Rec<E> {
    const result = schemas[entity].safeParse(raw);
    if (!result.success) throw new ValidationError(result.error.issues.map((i) => i.message).join('; '));
    return result.data as Rec<E>;
  }

  async get<E extends EntityName>(entity: E, id: string): Promise<Rec<E> | null> {
    const row = await this.backend.get(entity, id);
    return row && this.parse(entity, migrate(row.data));
  }

  async list<E extends EntityName>(entity: E, group: string, limit = 50): Promise<Rec<E>[]> {
    return (await this.backend.list(entity, group, limit)).map((r) => this.parse(entity, migrate(r.data)));
  }

  private row(change: Change): Write {
    const record = this.parse(change.entity, { ...change.record, schema: model.SCHEMA, version: change.record.version + 1 });
    const [group, sort] = (index[change.entity] as (r: unknown) => [string, string])(record);
    const row: Row = { version: record.version, group, sort, data: record };
    return { entity: change.entity, key: record.id, row, expect: change.record.version || null };
  }

  /**
   * No account id is stored: Jira already records who created each work item, and AIxLab never needs it.
   * Saves all changes and one audit entry together, or nothing.
   * Returns false when this exact request was already applied, so callers can retry safely.
   */
  async apply(request: Request, changes: Change[]): Promise<boolean> {
    const auditId = `${request.decisionId}:${request.id}`;
    const writes = [...changes.map((c) => this.row(c)), this.row({
      entity: 'audit',
      record: { schema: model.SCHEMA, id: auditId, version: 0, decisionId: request.decisionId, requestId: request.id, actor: request.actor === 'system' ? 'system' : 'person', action: request.action, at: request.at },
    })];
    try {
      await this.backend.commit(writes);
      return true;
    } catch (error) {
      if (error instanceof ConflictError && (await this.backend.get('audit', auditId))) return false;
      throw error;
    }
  }

  /** Reads a work item's decision, moving a Milestone 1 draft into the new store the first time. */
  async decisionForIssue(issueId: string, now: Date): Promise<model.Decision | null> {
    const id = `issue-${issueId}`;
    const current = await this.get('decision', id);
    if (current) return current;
    const legacy = await this.backend.legacyDraft(issueId);
    if (!legacy) return null;
    const upgraded = this.parse('decision', migrate(legacy));
    try {
      await this.apply(
        { id: 'migrate-0-1', actor: 'system', action: 'migrated', at: now.toISOString(), decisionId: id },
        [{ entity: 'decision', record: { ...upgraded, version: 0 } }],
      );
    } catch (error) {
      if (!(error instanceof ConflictError)) throw error; // someone else migrated it first
    }
    await this.backend.dropLegacyDraft(issueId);
    return this.get('decision', id);
  }
}
