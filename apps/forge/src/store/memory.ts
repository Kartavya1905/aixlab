// In-memory backend with the same conflict rules as Forge. Used by tests.
import { ConflictError, type Backend, type Row } from './backend';

export function memoryBackend(legacy: Record<string, unknown> = {}): Backend & { rows: Map<string, Row> } {
  const rows = new Map<string, Row>();
  const at = (entity: string, key: string) => `${entity}/${key}`;
  return {
    rows,
    get: async (entity, key) => structuredClone(rows.get(at(entity, key)) ?? null),
    commit: async (writes) => {
      for (const w of writes) {
        if ((rows.get(at(w.entity, w.key))?.version ?? null) !== w.expect) throw new ConflictError(w.key);
      }
      for (const w of writes) rows.set(at(w.entity, w.key), structuredClone(w.row));
    },
    list: async (entity, group, limit) => [...rows.entries()]
      .filter(([k, r]) => k.startsWith(`${entity}/`) && r.group === group)
      .map(([, r]) => structuredClone(r)).sort((a, b) => b.sort.localeCompare(a.sort)).slice(0, limit),
    legacyDraft: async (issueId) => structuredClone(legacy[issueId]),
    dropLegacyDraft: async (issueId) => { delete legacy[issueId]; },
  };
}
