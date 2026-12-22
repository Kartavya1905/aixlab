import { describe, expect, it } from 'vitest';
import { AccessError, addExperiment, confirmDecision, describeForModel, estimateExperiment, loadPanel, removeExperiment, saveDesigns, saveProposal, setEstimates, startDecision, type ConfirmInput, type Deps } from '../src/service';
import { ConflictError } from '../src/store/backend';
import { memoryBackend } from '../src/store/memory';
import { migrate } from '../src/store/migrations';
import { Repository, ValidationError } from '../src/store/repository';

const noWork = { find: async () => [], create: async () => 'X-9', link: async () => {}, comment: async () => {} };
const link = { id: 'jira:2', title: 'X-2: Research', url: 'https://s.atlassian.net/browse/X-2', provenance: [{ source: 'jira' as const, label: 'Linked' }] };
function setup(over: Partial<Deps> = {}, legacy: Record<string, unknown> = {}) {
  const backend = memoryBackend(legacy);
  const deps: Deps = {
    repo: new Repository(backend), actor: 'user-1', work: noWork, canEdit: async () => true, readDetails: async (ids) => Object.fromEntries(ids.map((i) => [i, `text of ${i}`])), now: () => new Date('2026-12-22T00:00:00Z'),
    readIssue: async (id) => ({ id, key: `X-${id}`, summary: `Question ${id}`, evidence: [link] }),
    sources: [{ name: 'jira', related: async (i) => i.evidence }], ...over,
  };
  return { deps, backend };
}
const claim = (statement: string, supporting: string[] = []) => ({ statement, prediction: 'p', observable: 'o', assumptions: [], supporting, conflicting: [] });
const suggestion = { objective: 'Raise activation', actions: ['Simplify onboarding', 'Rewrite messaging'], hypotheses: [claim('Too many steps', ['jira:2']), claim('Value is unclear')] };
const confirm = (requestId: string, version: number, objective = 'Raise activation'): ConfirmInput => ({ requestId, version, objective, actions: suggestion.actions, hypotheses: [claim('Too many steps'), claim('Value is unclear')] });

describe('decisions', () => {
  it('rejects options or explanations that repeat each other', async () => {
    const { deps } = setup();
    await startDecision(deps, '1');
    const good = confirm('c', 1);
    await expect(confirmDecision(deps, '1', { ...good, actions: ['Same', ' same'] })).rejects.toThrow(ValidationError);
    await expect(confirmDecision(deps, '1', { ...good, hypotheses: [claim('Same'), claim('Same ')] })).rejects.toThrow(ValidationError);
  });
  it('starts once and survives a restart', async () => {
    const { deps, backend } = setup();
    const decision = await startDecision(deps, '1');
    expect(decision).toMatchObject({ question: 'Question 1', confirmed: false, objective: null, version: 1 });
    await startDecision(deps, '1');
    const restarted = { ...deps, repo: new Repository(backend) };
    expect((await loadPanel(restarted, '1')).decision).toEqual(decision);
    expect(await deps.repo.list('audit', decision.id)).toHaveLength(1);
  });
  it('two people starting together end with one decision', async () => {
    const { deps } = setup();
    const [a, b] = await Promise.all([startDecision(deps, '1'), startDecision({ ...deps, actor: 'user-2' }, '1')]);
    expect(a).toEqual(b);
  });
  it('applies a retried request once', async () => {
    const { deps } = setup();
    await startDecision(deps, '1');
    expect((await confirmDecision(deps, '1', confirm('r1', 1))).version).toBe(2);
    expect((await confirmDecision(deps, '1', confirm('r1', 1))).version).toBe(2);
    expect((await deps.repo.list('audit', 'issue-1')).map((a) => a.action).sort()).toEqual(['confirmed', 'started']);
  });
  it('rejects a stale edit and keeps the first one', async () => {
    const { deps } = setup();
    await startDecision(deps, '1');
    await confirmDecision(deps, '1', confirm('r1', 1, 'First'));
    await expect(confirmDecision(deps, '1', confirm('r2', 1, 'Second'))).rejects.toThrow(ConflictError);
    expect((await loadPanel(deps, '1')).decision?.objective?.statement).toBe('First');
  });
});

describe('suggestions', () => {
  it('gives the model evidence with ids and text', async () => {
    const { deps } = setup();
    const seen = await describeForModel(deps, 'X-1');
    expect(seen.evidence).toEqual([{ id: 'jira:2', title: 'X-2: Research', why: 'Linked', text: 'text of jira:2' }]);
  });
  it('is saved for review but changes nothing until a person confirms', async () => {
    const { deps } = setup();
    expect(await saveProposal(deps, '1', '```json\n' + JSON.stringify(suggestion) + '\n```')).toEqual({ saved: true, workItem: 'X-1' });
    const draft = (await loadPanel(deps, '1')).decision!;
    expect(draft).toMatchObject({ confirmed: false, actions: [], hypotheses: [], proposal: suggestion });
    const done = await confirmDecision(deps, '1', { requestId: 'c', version: draft.version, ...suggestion });
    expect(done).toMatchObject({ confirmed: true, proposal: null, evidence: [{ id: 'jira:2' }] });
    expect(done.hypotheses.map((h) => [h.id, h.prior, h.priorSource])).toEqual([['h1', 0.5, 'assumed'], ['h2', 0.5, 'assumed']]);
  });
  it('rejects bad suggestions with reasons and stores nothing', async () => {
    const { deps, backend } = setup();
    const [first, second] = suggestion.hypotheses;
    for (const [bad, reason] of [
      ['not json', /JSON/],
      [{ ...suggestion, hypotheses: [first] }, /hypotheses/],
      [{ ...suggestion, actions: ['Same', 'same '] }, /differ/],
      [{ ...suggestion, hypotheses: [{ ...first, supporting: ['jira:999'] }, second] }, /not an evidence id/],
      [{ ...suggestion, hypotheses: [{ ...first, probability: 0.9 }, second] }, /probability/],
    ] as const) {
      const result = await saveProposal(deps, '1', typeof bad === 'string' ? bad : JSON.stringify(bad));
      expect(result.saved).toBe(false);
      expect(result.saved === false && result.problems.join()).toMatch(reason);
    }
    expect(backend.rows.size).toBe(0);
  });
  it('does not let a person or browser cite evidence nobody checked', async () => {
    const { deps } = setup();
    await startDecision(deps, '1');
    await expect(confirmDecision(deps, '1', { ...confirm('r', 1), hypotheses: [claim('a', ['jira:77']), claim('b')] })).rejects.toThrow(ValidationError);
  });
});

describe('estimates', () => {
  const numbers = { priors: { h1: 60, h2: 40 }, utilities: { a1: { h1: 100, h2: 20 }, a2: { h1: 30, h2: 90 } } };
  async function ready() {
    const { deps } = setup();
    await startDecision(deps, '1');
    await confirmDecision(deps, '1', confirm('r1', 1));
    return deps;
  }
  it('gives no analysis until the team supplies numbers, then explains the choice', async () => {
    const deps = await ready();
    expect((await loadPanel(deps, '1')).analysis).toBeNull();
    const saved = await setEstimates(deps, '1', { requestId: 'e1', version: 2, ...numbers });
    expect(saved.hypotheses.map((h) => h.priorSource)).toEqual(['elicited', 'elicited']);
    expect((await loadPanel(deps, '1')).analysis?.ranking[0]).toEqual({ actionId: 'a1', utility: 68 });
  });
  it('rejects percentages that do not add up, missing scores and scores out of range', async () => {
    const deps = await ready();
    for (const bad of [{ priors: { h1: 60, h2: 60 } }, { utilities: { a1: numbers.utilities.a1 } }, { utilities: { ...numbers.utilities, a2: { h1: 30, h2: 900 } } }]) {
      await expect(setEstimates(deps, '1', { requestId: 'bad', version: 2, ...numbers, ...bad } as never)).rejects.toThrow(ValidationError);
    }
  });
  it('keeps numbers for unchanged wording and asks again for the rest', async () => {
    const deps = await ready();
    await setEstimates(deps, '1', { requestId: 'e1', version: 2, ...numbers });
    const swapped = { ...confirm('r2', 3), actions: [suggestion.actions[1]!, suggestion.actions[0]!] };
    expect((await confirmDecision(deps, '1', swapped)).actions[0]!.utility).toEqual({ h1: 30, h2: 90 });
    const edited = await confirmDecision(deps, '1', { ...confirm('r3', 4), actions: ['Something new', suggestion.actions[0]!] });
    expect(edited.actions.map((a) => a.utility)).toEqual([{}, { h1: 100, h2: 20 }]);
    expect(edited.hypotheses[0]!.prior).toBeCloseTo(0.6);
    expect((await loadPanel(deps, '1')).analysis).toBeNull();
  });
});

describe('tests', () => {
  const design = { kind: 'interview' as const, name: 'Talk to 5 new users', method: 'm', audience: 'a', measure: 'c', yesResult: 'y' };
  async function ready() {
    const made = setup();
    await startDecision(made.deps, '1');
    await confirmDecision(made.deps, '1', confirm('r1', 1));
    await setEstimates(made.deps, '1', { requestId: 'e1', version: 2, priors: { h1: 60, h2: 40 }, utilities: { a1: { h1: 100, h2: 20 }, a2: { h1: 30, h2: 90 } } });
    return made;
  }
  it('goes from a suggested design to advice only after the team adds numbers', async () => {
    const { deps } = await ready();
    expect(await saveDesigns(deps, '1', JSON.stringify([design]))).toEqual({ saved: true, workItem: 'X-1' });
    expect(await saveDesigns(deps, '1', JSON.stringify([design]))).toMatchObject({ saved: false });
    let panel = await loadPanel(deps, '1');
    expect(panel).toMatchObject({ advice: null, experiments: [{ suggestedBy: 'rovo', estimate: null }] });
    const { id: experimentId, version } = panel.experiments[0]!;
    await estimateExperiment(deps, '1', { requestId: 'x1', experimentId, version, chanceOfYes: { h1: 80, h2: 30 }, cost: 5, delayCost: 1, downside: 1 });
    panel = await loadPanel(deps, '1');
    expect(panel.advice?.ranked[0]?.netValue).toBeCloseTo(4.2, 9);
    await removeExperiment(deps, '1', { requestId: 'x2', experimentId, version: 2 });
    expect((await loadPanel(deps, '1')).experiments).toEqual([]);
  });
  it('rejects model numbers, unconfirmed decisions and tests from another work item', async () => {
    const { deps } = await ready();
    expect(await saveDesigns(deps, '1', JSON.stringify([{ ...design, successRate: 0.9 }]))).toMatchObject({ saved: false });
    expect(await saveDesigns(deps, '2', JSON.stringify([design]))).toMatchObject({ saved: false });
    await addExperiment(deps, '1', { requestId: 'n1', design });
    const { id: experimentId } = (await loadPanel(deps, '1')).experiments[0]!;
    await startDecision(deps, '2');
    await confirmDecision(deps, '2', confirm('r1', 1));
    await expect(removeExperiment(deps, '2', { requestId: 'z', experimentId, version: 1 })).rejects.toThrow(ValidationError);
    await expect(estimateExperiment(deps, '1', { requestId: 'y', experimentId, version: 1, chanceOfYes: { h1: 80 }, cost: 1, delayCost: 0, downside: 0 })).rejects.toThrow(ValidationError);
  });
});

describe('validation and access', () => {
  it('rejects invalid writes without leaving anything behind', async () => {
    const { deps, backend } = setup();
    const decision = await startDecision(deps, '1');
    const size = backend.rows.size;
    const request = { id: 'bad', actor: 'user-1', action: 'edit', at: decision.updatedAt, decisionId: decision.id };
    const h = (id: string, prior: number) => ({ ...claim(id), id, prior, priorSource: 'assumed' as const });
    for (const bad of [
      { question: ' ' }, { confirmed: true }, { hypotheses: [h('a', 0.5), h('b', 0.4)] }, { hypotheses: [h('a', 0.5), h('a', 0.5)] },
      { actions: [{ id: 'x', name: 'X', utility: { ghost: 1 } }] }, { evidence: [{ id: '' }] },
    ]) {
      await expect(deps.repo.apply(request, [{ entity: 'decision', record: { ...decision, ...bad } }])).rejects.toThrow(ValidationError);
    }
    expect(backend.rows.size).toBe(size);
  });
  it('writes several records together or not at all', async () => {
    const { deps } = setup();
    const decision = await startDecision(deps, '1');
    const at = decision.updatedAt;
    const task = { schema: 5 as const, id: 't1', version: 0, decisionId: decision.id, issueId: '1', contextId: 'c', cancelled: false, lastMessageId: null, final: null, updatedAt: at };
    await expect(deps.repo.apply({ id: 'r', actor: 'u', action: 'x', at, decisionId: decision.id },
      [{ entity: 'agent-task', record: task }, { entity: 'decision', record: { ...decision, version: 9 } }])).rejects.toThrow(ConflictError);
    expect(await deps.repo.get('agent-task', 't1')).toBeNull();
  });
  it('never stores an account id', async () => {
    const { deps, backend } = setup();
    await startDecision(deps, '1');
    expect(JSON.stringify([...backend.rows.values()])).not.toContain(deps.actor);
  });
  it('blocks people who cannot see or edit the work item', async () => {
    const hidden = setup({ readIssue: async () => { throw new AccessError('no'); } });
    await expect(startDecision(hidden.deps, '1')).rejects.toThrow(AccessError);
    const readOnly = setup({ canEdit: async () => false });
    await expect(startDecision(readOnly.deps, '1')).rejects.toThrow(AccessError);
    expect(hidden.backend.rows.size + readOnly.backend.rows.size).toBe(0);
  });
});

describe('migrations', () => {
  const old = { id: 'issue-1', issueId: '1', issueKey: 'X-1', question: 'Old', objective: null, confirmed: false, actions: [], hypotheses: [], evidence: [{ id: 'jira:2', source: 'jira', title: 'Secret', url: 'https://x' }], createdAt: '2026-12-22T00:00:00.000Z', updatedAt: '2026-12-22T00:00:00.000Z' };
  it('moves a Milestone 1 draft across once', async () => {
    const legacy: Record<string, unknown> = { 1: old };
    const { deps } = setup({}, legacy);
    const [a, b] = await Promise.all([loadPanel(deps, '1'), loadPanel(deps, '1')]);
    expect(a.decision).toMatchObject({ question: 'Old', schema: 5, version: 1, unknowns: [], proposal: null, evidence: [{ id: 'jira:2' }] });
    expect(b.decision).toEqual(a.decision);
    expect(legacy).toEqual({});
  });
  it('refuses data from a newer version of the app', () => {
    expect(() => migrate({ schema: 99 })).toThrow(/No migration/);
  });
});
