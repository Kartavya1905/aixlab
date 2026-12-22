// Data migrations, applied lazily when an old record is read. Each step upgrades exactly one version.
import { SCHEMA } from '../domain/types';

type Raw = Record<string, unknown>;

const steps: Record<number, (old: Raw) => Raw> = {
  // 0 -> 1: Milestone 1 drafts had a text-only objective and no version, unknowns or schema number.
  0: (old) => ({
    ...old, schema: 1, version: 1, unknowns: [],
    objective: typeof old.objective === 'string' ? { statement: old.objective, utilityUnit: 'points' } : null,
    confirmed: false,
  }),
  // 1 -> 2: evidence titles and links are no longer stored, only references.
  1: (old) => ({
    ...old, schema: 2,
    ...(Array.isArray(old.evidence) && { evidence: (old.evidence as { id: string }[]).map(({ id }) => ({ id })) }),
  }),
  // 2 -> 3: decisions can hold a suggestion. No hypotheses existed before this version.
  2: (old) => ({ ...old, schema: 3, ...('confirmed' in old && { proposal: null }) }),
  // 3 -> 4: only the experiment format changed, and none had been stored.
  3: (old) => ({ ...old, schema: 4 }),
  // 4 -> 5: experiments list the Jira work items created for them.
  4: (old) => ({ ...old, schema: 5, ...('design' in old ? { work: [] } : {}) }),
};

export function migrate(raw: unknown): Raw {
  if (typeof raw !== 'object' || raw === null) throw new Error('Stored record is not an object');
  let value = raw as Raw;
  for (let v = Number(value.schema ?? 0); v !== SCHEMA; v = Number(value.schema)) {
    const step = steps[v];
    if (!step) throw new Error(`No migration from schema ${v}`); // includes data written by a newer app
    value = step(value);
  }
  return value;
}
