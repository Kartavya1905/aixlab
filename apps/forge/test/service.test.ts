import { describe, expect, it } from 'vitest';
import { getDecision } from '../src/mcp/tools';
import { AccessError, loadPanel, setObjective, startDecision, type Deps } from '../src/service';
import { ConflictError } from '../src/store/backend';
import { memoryBackend } from '../src/store/memory';
import { migrate } from '../src/store/migrations';
import { Repository, ValidationError } from '../src/store/repository';

const link = { id: 'jira:2', source: 'jira' as const, title: 'X-2: Research', url: 'https://s.atlassian.net/browse/X-2' };
function setup(over: Partial<Deps> = {}, legacy: Record<string, unknown> = {}) {
  const backend = memoryBackend(legacy);
  const deps: Deps = {
    repo: new Repository(backend), actor: 'user-1', canEdit: async () => true, now: () => new Date('2026-12-22T00:00:00Z'),
    readIssue: async (id) => ({ id, key: `X-${id}`, summary: `Question ${id}`, evidence: [link] }),
    sources: [{ name: 'jira', related: async (i) => ({ available: true, evidence: [...i.evidence, ...i.evidence] }) }], ...over,
  };
  return { deps, backend };
}
const objective = (requestId: string, version: number, statement = 'Raise activation') => ({ requestId, version, statement, utilityUnit: 'points' });

describe('decisions', () => {
  it('starts once and survives a restart', async () => {
    const { deps, backend } = setup();
    const { decision } = await startDecision(deps, '1');
    expect(decision).toMatchObject({ question: 'Question 1', confirmed: false, objective: null, version: 1 });
    expect(decision.evidence).toHaveLength(1);
    await startDecision(deps, '1');
    const restarted = { ...deps, repo: new Repository(backend) };
    expect((await loadPanel(restarted, '1')).decision).toEqual(decision);
    expect(await deps.repo.list('audit', decision.id)).toHaveLength(1);
  });
  it('two people starting together end with one decision', async () => {
    const { deps } = setup();
    const [a, b] = await Promise.all([startDecision(deps, '1'), startDecision({ ...deps, actor: 'user-2' }, '1')]);
    expect(a.decision).toEqual(b.decision);
  });
  it('applies a retried request once', async () => {
    const { deps } = setup();
    await startDecision(deps, '1');
    expect((await setObjective(deps, '1', objective('r1', 1))).version).toBe(2);
    expect((await setObjective(deps, '1', objective('r1', 1))).version).toBe(2);
    expect((await deps.repo.list('audit', 'issue-1')).map((a) => a.action).sort()).toEqual(['objective-set', 'started']);
  });
  it('rejects a stale edit and keeps the first one', async () => {
    const { deps } = setup();
    await startDecision(deps, '1');
    await setObjective(deps, '1', objective('r1', 1, 'First'));
    await expect(setObjective(deps, '1', objective('r2', 1, 'Second'))).rejects.toThrow(ConflictError);
    expect((await loadPanel(deps, '1')).decision?.objective?.statement).toBe('First');
  });
  it('reports a failing source instead of hiding it', async () => {
    const { deps } = setup({ sources: [{ name: 'confluence', related: async () => { throw new Error('down'); } }] });
    expect((await startDecision(deps, '1')).unavailable).toEqual([{ source: 'confluence', reason: 'Request failed' }]);
  });
});

describe('validation and access', () => {
  it('rejects invalid writes without leaving anything behind', async () => {
    const { deps, backend } = setup();
    const { decision } = await startDecision(deps, '1');
    const size = backend.rows.size;
    const request = { id: 'bad', actor: 'user-1', action: 'edit', at: decision.updatedAt, decisionId: decision.id };
    const h = (id: string, prior: number) => ({ id, statement: id, prior, priorSource: 'assumed' as const });
    for (const bad of [
      { question: ' ' }, { confirmed: true }, { hypotheses: [h('a', 0.5), h('b', 0.4)] }, { hypotheses: [h('a', 0.5), h('a', 0.5)] },
      { actions: [{ id: 'x', name: 'X', utility: { ghost: 1 } }] }, { evidence: [{ ...link, url: 'javascript:alert(1)' }] },
    ]) {
      await expect(deps.repo.apply(request, [{ entity: 'decision', record: { ...decision, ...bad } }])).rejects.toThrow(ValidationError);
    }
    expect(backend.rows.size).toBe(size);
  });
  it('writes several records together or not at all', async () => {
    const { deps } = setup();
    const { decision } = await startDecision(deps, '1');
    const at = decision.updatedAt;
    const task = { schema: 1 as const, id: 't1', version: 0, decisionId: decision.id, state: 'running' as const, updatedAt: at };
    await expect(deps.repo.apply({ id: 'r', actor: 'u', action: 'x', at, decisionId: decision.id },
      [{ entity: 'agent-task', record: task }, { entity: 'decision', record: { ...decision, version: 9 } }])).rejects.toThrow(ConflictError);
    expect(await deps.repo.get('agent-task', 't1')).toBeNull();
  });
  it('blocks people who cannot see or edit the work item', async () => {
    const hidden = setup({ readIssue: async () => { throw new AccessError('no'); } });
    await expect(startDecision(hidden.deps, '1')).rejects.toThrow(AccessError);
    const readOnly = setup({ canEdit: async () => false });
    await expect(startDecision(readOnly.deps, '1')).rejects.toThrow(AccessError);
    expect(hidden.backend.rows.size + readOnly.backend.rows.size).toBe(0);
    const { deps } = setup();
    await startDecision(deps, '1');
    expect(await getDecision(deps.repo, async () => false, '1', deps.now())).toEqual({ found: false });
    expect((await getDecision(deps.repo, async () => true, '1', deps.now())).found).toBe(true);
  });
});

describe('migrations', () => {
  const old = { id: 'issue-1', issueId: '1', issueKey: 'X-1', question: 'Old', objective: null, confirmed: false, actions: [], hypotheses: [], evidence: [link], createdAt: '2026-12-22T00:00:00.000Z', updatedAt: '2026-12-22T00:00:00.000Z' };
  it('moves a Milestone 1 draft across once', async () => {
    const legacy: Record<string, unknown> = { 1: old };
    const { deps } = setup({}, legacy);
    const [a, b] = await Promise.all([loadPanel(deps, '1'), loadPanel(deps, '1')]);
    expect(a.decision).toMatchObject({ question: 'Old', schema: 1, version: 1, unknowns: [] });
    expect(b.decision).toEqual(a.decision);
    expect(legacy).toEqual({});
  });
  it('refuses data from a newer version of the app', () => {
    expect(() => migrate({ schema: 99 })).toThrow(/No migration/);
  });
});
