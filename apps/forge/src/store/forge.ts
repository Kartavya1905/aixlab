// Forge Custom Entity Store backend. Forge namespaces every key by app, environment and installation,
// so one tenant cannot read another tenant's records.
import { Filter, FilterConditions, kvs, Sort } from '@forge/kvs';
import { ConflictError, type Backend, type Row } from './backend';

const legacyKey = (issueId: string) => `decision:issue:${issueId}`;
const errorCode = (error: unknown) => String((error as { code?: unknown } | null)?.code ?? '');

export const forgeBackend: Backend = {
  get: async (entity, key) => (await kvs.entity<Row>(entity).get(key)) ?? null,
  commit: async (writes) => {
    const tx = kvs.transact();
    for (const w of writes) {
      const condition = w.expect === null ? FilterConditions.notExists() : FilterConditions.equalTo(w.expect);
      tx.set<Row>(w.key, w.row, { entityName: w.entity, conditions: new Filter<Row>().and('version', condition) });
    }
    try {
      await tx.execute();
    } catch (error) {
      // Decide by reading back, not by trusting an error code: also covers a commit whose reply was lost.
      const current = await Promise.all(writes.map((w) => kvs.entity<Row>(w.entity).get(w.key)));
      if (current.some((row, i) => (row?.version ?? null) !== writes[i]!.expect)) {
        console.warn('commit conflict', errorCode(error));
        throw new ConflictError('The record changed');
      }
      throw error;
    }
  },
  list: async (entity, group, limit) => {
    const page = await kvs.entity<Row>(entity).query()
      .index('by-group', { partition: [group] }).sort(Sort.DESC).limit(limit).getMany();
    return page.results.map((r) => r.value);
  },
  legacyDraft: (issueId) => kvs.get(legacyKey(issueId)),
  dropLegacyDraft: (issueId) => kvs.delete(legacyKey(issueId)),
};
