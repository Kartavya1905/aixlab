import { expect, it } from 'vitest';
import type { Decision } from '../src/domain/types';
import { loadPanel, startDecision, type Deps } from '../src/service';
import { getDecision } from '../src/mcp/tools';

function setup(over: Partial<Deps> = {}) {
  const rows = new Map<string, Decision>();
  const link = { id: 'jira:2', source: 'jira' as const, title: 'X-2: Research', url: 'https://s/browse/X-2' };
  const deps: Deps = {
    store: { getByIssue: async (id) => rows.get(id) ?? null, save: async (d) => { rows.set(d.issueId, d); } },
    readIssue: async (id) => ({ id, key: `X-${id}`, summary: `Question ${id}`, evidence: [link] }),
    sources: [{ name: 'jira', related: async (i) => ({ available: true, evidence: [...i.evidence, ...i.evidence] }) }],
    now: () => new Date('2026-12-22T00:00:00Z'), ...over,
  };
  return { deps, rows };
}

it('creates a draft from the work item once and reloads it', async () => {
  const { deps, rows } = setup();
  const first = await startDecision(deps, '1');
  expect(first.decision).toMatchObject({ question: 'Question 1', confirmed: false, objective: null });
  expect(first.decision.evidence).toHaveLength(1); // duplicates removed
  await startDecision({ ...deps, now: () => new Date('2027-01-01') }, '1');
  expect(rows.size).toBe(1);
  expect((await loadPanel(deps, '1')).decision?.createdAt).toBe('2026-12-22T00:00:00.000Z');
});

it('reports a failing source instead of hiding it', async () => {
  const { deps } = setup({ sources: [{ name: 'confluence', related: async () => { throw new Error('down'); } }] });
  expect((await startDecision(deps, '1')).unavailable).toEqual([{ source: 'confluence', reason: 'Request failed' }]);
});

it('stores nothing and reveals nothing without access', async () => {
  const { deps, rows } = setup({ readIssue: async () => { throw new Error('no access'); } });
  await expect(startDecision(deps, '1')).rejects.toThrow();
  expect(rows.size).toBe(0);
  const open = setup();
  await startDecision(open.deps, '1');
  expect(await getDecision(open.deps.store, async () => false, '1')).toEqual({ found: false });
  expect((await getDecision(open.deps.store, async () => true, '1')).found).toBe(true);
});
