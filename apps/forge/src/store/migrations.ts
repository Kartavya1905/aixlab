// Data migrations, applied lazily when an old record is read. Each step upgrades exactly one version.
type Raw = Record<string, unknown>;

const steps: Record<number, (old: Raw) => Raw> = {
  // 0 -> 1: Milestone 1 drafts had a text-only objective and no version, unknowns or schema number.
  0: (old) => ({
    ...old, schema: 1, version: 1, unknowns: [],
    objective: typeof old.objective === 'string' ? { statement: old.objective, utilityUnit: 'points' } : null,
    confirmed: false,
  }),
};
export const CURRENT_SCHEMA = 1;

export function migrate(raw: unknown): Raw {
  if (typeof raw !== 'object' || raw === null) throw new Error('Stored record is not an object');
  let value = raw as Raw;
  for (let v = Number(value.schema ?? 0); v !== CURRENT_SCHEMA; v = Number(value.schema)) {
    const step = steps[v];
    if (!step) throw new Error(`No migration from schema ${v}`); // includes data written by a newer app
    value = step(value);
  }
  return value;
}
