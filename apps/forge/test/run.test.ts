import { describe, expect, it } from 'vitest';
import { cancelTask, getTask, receive, TaskNotFound } from '../src/agent/tasks';
import type { NewWork } from '../src/context/jira-work';
import { compareExperiments, findConsequentialUnknown, getDecision, getReusableFinding } from '../src/mcp/tools';
import { loadFindings } from '../src/learning';
import { approveExperiment, submitResult } from '../src/run';
import { AccessError, addExperiment, confirmDecision, discardProposal, estimateExperiment, loadPanel, saveProposal, setEstimates, startDecision, type Deps } from '../src/service';
import { memoryBackend } from '../src/store/memory';
import { Repository } from '../src/store/repository';

const design = { kind: 'controlled' as const, name: 'Shorter setup', method: 'Show half of new users fewer steps', audience: 'New users', measure: 'Share who finish', yesResult: 'More finish' };
const claim = (statement: string) => ({ statement, prediction: 'p', observable: 'o', assumptions: [], supporting: [], conflicting: [] });

function setup(over: Partial<Deps> = {}) {
  const items: (NewWork & { key: string })[] = [];
  const comments: string[] = [];
  const links: string[][] = [];
  const clock = { now: Date.parse('2026-12-22T00:00:00Z') };
  const deps: Deps = {
    repo: new Repository(memoryBackend()), actor: 'user-1', now: () => new Date(clock.now), canEdit: async () => true, readDetails: async () => ({}), sources: [],
    readIssue: async (id) => ({ id, key: `X-${id}`, summary: `Question ${id}`, evidence: [] }),
    work: {
      find: async (label) => items.filter((i) => i.label === label).map(({ key, summary }) => ({ key, summary })),
      create: async (item) => { const key = `X-${items.length + 10}`; items.push({ ...item, key }); return key; },
      link: async (a, b) => { links.push([a, b]); }, comment: async (key, text) => { comments.push(`${key} ${text}`); },
    }, ...over,
  };
  return { deps, items, comments, links, clock };
}
/** The worked example: 60/40 beliefs, a test with 80%/30% and total cost 7. */
async function ready(over: Partial<Deps> = {}, cost = 5, first = 'Too long') {
  const made = setup(over);
  const { deps } = made;
  await startDecision(deps, '1');
  await confirmDecision(deps, '1', { requestId: 'c', version: 1, objective: 'o', actions: ['Simplify', 'Rewrite'], hypotheses: [claim(first), claim('Unclear')] });
  await setEstimates(deps, '1', { requestId: 'e', version: 2, priors: { h1: 60, h2: 40 }, utilities: { a1: { h1: 100, h2: 20 }, a2: { h1: 30, h2: 90 } } });
  await addExperiment(deps, '1', { requestId: 'n', design });
  const experimentId = (await loadPanel(deps, '1')).experiments[0]!.id;
  await estimateExperiment(deps, '1', { requestId: 't', experimentId, version: 1, chanceOfYes: { h1: 80, h2: 30 }, cost, delayCost: 1, downside: 1 });
  return { ...made, experimentId };
}
const readyWith = (first: string) => ready({}, 5, first);
const only = async (deps: Deps) => (await loadPanel(deps, '1')).experiments[0]!;

describe('running a test', () => {
  it('a late suggestion cannot hide the result form, and one already waiting can be discarded', async () => {
    const { deps, experimentId } = await ready();
    const late = JSON.stringify({ objective: 'o', actions: ['A', 'B'], hypotheses: [claim('One'), claim('Two')] });
    expect(await saveProposal(deps, '1', late)).toMatchObject({ saved: true });
    await approveExperiment(deps, '1', { requestId: 'a', experimentId, version: 2 });
    expect(await saveProposal(deps, '1', late)).toMatchObject({ saved: false });
    const before = (await loadPanel(deps, '1')).decision!;
    expect(before.proposal).not.toBeNull();
    await discardProposal(deps, '1', { requestId: 'd', version: before.version });
    const after = (await loadPanel(deps, '1')).decision!;
    expect(after).toMatchObject({ proposal: null, confirmed: true, actions: before.actions, hypotheses: before.hypotheses });
    await submitResult(deps, '1', { requestId: 'r', experimentId, version: (await only(deps)).version, outcome: 'no', note: '', synthetic: true });
    expect((await only(deps)).status).toBe('finished');
  });
  it('only people who can edit may discard a suggestion', async () => {
    const { deps } = await ready();
    await expect(discardProposal({ ...deps, canEdit: async () => false }, '1', { requestId: 'd', version: 3 })).rejects.toThrow(AccessError);
  });
  it('approval creates the six kinds of work once, linked to the decision', async () => {
    const { deps, items, links, experimentId } = await ready();
    const target = { requestId: 'go', experimentId, version: 2 };
    await approveExperiment(deps, '1', target);
    await approveExperiment(deps, '1', target);
    expect((await only(deps)).work.map((w) => w.role)).toEqual(['Experiment', 'Treatment', 'Comparison group', 'Measurement', 'Review', 'Outcome reporting']);
    expect(items).toHaveLength(6);
    expect(items.slice(1).every((i) => i.parent === items[0]!.key && i.project === 'X')).toBe(true);
    expect(links).toEqual([['X-1', items[0]!.key]]);
    expect(items[0]!.description.join(' ')).toContain('If no, the best choice is: Rewrite');
  });
  it('two people approving together create one set', async () => {
    const { deps, items, experimentId } = await ready();
    const both = await Promise.allSettled(['a', 'b'].map((requestId) => approveExperiment(deps, '1', { requestId, experimentId, version: 2 })));
    expect(both.map((r) => r.status).sort()).toEqual(['fulfilled', 'rejected']);
    expect(items).toHaveLength(6);
  });
  it('continues after a partial failure without duplicates', async () => {
    const { deps, items, experimentId } = await ready();
    const { create } = deps.work;
    deps.work.create = async (i) => { if (i.summary.startsWith('Review')) throw new Error('Jira 500'); return create(i); };
    await expect(approveExperiment(deps, '1', { requestId: 'go', experimentId, version: 2 })).rejects.toThrow(/did not create 1/);
    expect(await only(deps)).toMatchObject({ status: 'approved', version: 4 });
    deps.work.create = create;
    await approveExperiment(deps, '1', { requestId: 'go2', experimentId, version: 4 });
    expect((await only(deps)).status).toBe('running');
    expect(items.map((i) => i.summary).sort()).toHaveLength(6);
    expect(new Set(items.map((i) => i.summary)).size).toBe(6);
  });
  it('waits before taking over an attempt that may still be running', async () => {
    const { deps, clock, items, experimentId } = await ready();
    const { find } = deps.work;
    deps.work.find = async () => { throw new Error('timeout'); };
    await expect(approveExperiment(deps, '1', { requestId: 'go', experimentId, version: 2 })).rejects.toThrow('timeout');
    deps.work.find = find;
    await expect(approveExperiment(deps, '1', { requestId: 'go2', experimentId, version: 3 })).rejects.toThrow(/still being created/);
    clock.now += 61_000;
    await approveExperiment(deps, '1', { requestId: 'go3', experimentId, version: 3 });
    expect(items).toHaveLength(6);
  });
  it('a "no" result updates beliefs by Bayes and changes the choice, once', async () => {
    const { deps, comments, experimentId } = await ready();
    await approveExperiment(deps, '1', { requestId: 'go', experimentId, version: 2 });
    const result = { requestId: 'r', experimentId, version: (await only(deps)).version, outcome: 'no' as const, note: '', synthetic: true };
    await submitResult(deps, '1', result);
    const { decision, analysis, experiments } = await loadPanel(deps, '1');
    expect(decision!.hypotheses[0]).toMatchObject({ priorSource: 'estimated' });
    expect(decision!.hypotheses[0]!.prior).toBeCloseTo(0.12 / 0.4, 9); // 0.6*0.2 / (0.6*0.2 + 0.4*0.7)
    expect(analysis!.bestActionId).toBe('a2');
    expect(experiments[0]!.result).toMatchObject({ outcomeId: 'no', synthetic: true, choiceBefore: 'Simplify', choiceAfter: 'Rewrite' });
    expect(comments).toEqual([expect.stringMatching(/^X-10 \[Synthetic test data\].*Rewrite/)]);
    await expect(submitResult(deps, '1', { ...result, requestId: 'again' })).rejects.toThrow(/not running/);
  });
  it('an inconclusive result changes no belief', async () => {
    const { deps, experimentId } = await ready();
    await approveExperiment(deps, '1', { requestId: 'go', experimentId, version: 2 });
    await submitResult(deps, '1', { requestId: 'r', experimentId, version: 4, outcome: 'inconclusive', note: 'too few people', synthetic: true });
    const { decision, experiments } = await loadPanel(deps, '1');
    expect(decision!.hypotheses.map((h) => h.prior)).toEqual([0.6, 0.4]);
    expect(experiments[0]).toMatchObject({ status: 'finished', result: { outcomeId: null, choiceAfter: 'Simplify' } });
  });
  it('explanations cannot change under a running test', async () => {
    const { deps, experimentId } = await ready();
    await approveExperiment(deps, '1', { requestId: 'go', experimentId, version: 2 });
    await expect(confirmDecision(deps, '1', { requestId: 'c2', version: 3, objective: 'o', actions: ['A', 'B'], hypotheses: [claim('x'), claim('y')] })).rejects.toThrow(/test is running/);
  });
});

describe('learning across decisions', () => {
  async function learned() {
    const made = await ready();
    const { deps, experimentId } = made;
    await approveExperiment(deps, '1', { requestId: 'go', experimentId, version: 2 });
    await submitResult(deps, '1', { requestId: 'r', experimentId, version: 4, outcome: 'yes', note: '', synthetic: true });
    await startDecision(deps, '2');
    await confirmDecision(deps, '2', { requestId: 'c', version: 1, objective: 'o', actions: ['A', 'B'], hypotheses: [claim('Setup is too long for new people'), claim('Price')] });
    return made;
  }
  const ready = () => readyWith('Setup is too long for new people');
  it('a result is found from another work item, with where it came from', async () => {
    const { deps } = await learned();
    const found = await loadFindings(deps, '2');
    expect(found).toMatchObject([{ hypothesisId: 'h1', reuse: { label: 'Needs lightweight validation' }, finding: { issueKey: 'X-1', testName: 'Shorter setup', outcome: 'supported', synthetic: true } }]);
    expect(await loadFindings(deps, '1')).toEqual([]);
  });
  it('is labelled reusable once the new decision looks at the same people and measure', async () => {
    const { deps } = await learned();
    await addExperiment(deps, '2', { requestId: 'n2', design });
    expect((await loadFindings(deps, '2'))[0]!.reuse.label).toBe('Likely reusable');
  });
  it('is hidden from people who cannot open the original work item', async () => {
    const { deps } = await learned();
    const stranger: Deps = { ...deps, readIssue: async (id) => { if (id === '1') throw new AccessError('no'); return deps.readIssue(id); } };
    expect(await loadFindings(stranger, '2')).toEqual([]);
  });
});

describe('MCP tools', () => {
  const query = { explanation: 'Is the setup too long for people?', population: '', measure: '' };
  it('answer with the same numbers as the panel', async () => {
    const { deps } = await ready();
    expect(await getDecision(deps, '1')).toMatchObject({ workItem: 'X-1', bestOptionToday: 'Simplify', options: [{ averageScore: 68 }, { averageScore: 54 }], tests: [{ name: 'Shorter setup', result: null }] });
    expect(await findConsequentialUnknown(deps, '1')).toMatchObject({ ready: true, consequentialUnknown: { chanceTheAnswerChangesTheChoice: 0.4, pointsGainedByKnowing: 28 } });
    expect(await compareExperiments(deps, '1')).toMatchObject({ advice: 'Run “Shorter setup” first.', ranked: [{ pointsGained: 11.2, cost: 7, netPoints: 4.2 }] });
  });
  it('say to act now when no test is worth its cost', async () => {
    const { deps } = await ready({}, 30);
    expect(await compareExperiments(deps, '1')).toMatchObject({ advice: 'Act now. Further experimentation is not worth the cost.' });
  });
  it('do not guess before the team has given estimates', async () => {
    const { deps } = setup();
    await expect(getDecision(deps, '1')).rejects.toThrow(/no AIxLab decision/);
    await startDecision(deps, '1');
    expect(await getDecision(deps, '1')).toMatchObject({ bestOptionToday: null, confirmedByTeam: false });
    expect(await compareExperiments(deps, '1')).toMatchObject({ ready: false });
  });
  it('find earlier results, and hide work items the person cannot open', async () => {
    const { deps, experimentId } = await readyWith('Setup is too long for new people');
    await approveExperiment(deps, '1', { requestId: 'go', experimentId, version: 2 });
    await submitResult(deps, '1', { requestId: 'r', experimentId, version: 4, outcome: 'no', note: '', synthetic: true });
    expect((await getReusableFinding(deps, query)).findings).toMatchObject([{ workItem: 'X-1', evidence: 'contradicted', madeUpData: true, label: 'Needs lightweight validation' }]);
    expect((await getDecision(deps, '1')).about).toContain('made-up results');
    expect(await compareExperiments(deps, '1')).toMatchObject({ advice: expect.stringContaining('No test is listed') });
    const stranger: Deps = { ...deps, readIssue: async () => { throw new AccessError('no'); } };
    expect((await getReusableFinding(stranger, query)).findings).toEqual([]);
    for (const tool of [getDecision, findConsequentialUnknown, compareExperiments]) await expect(tool(stranger, '1')).rejects.toThrow(AccessError);
  });
});

describe('assigned agent', () => {
  const assign = { messageId: 'm0', taskId: null, contextId: null, issueId: '1', text: 'You have been assigned' };
  const say = (taskId: string, messageId: string, text: string) => ({ messageId, taskId, contextId: null, issueId: null, text });

  it('runs assign, approve, report and finish, surviving a restart at every step', async () => {
    const { deps, items } = await ready();
    const restart = (): Deps => ({ ...deps }); // nothing is kept in memory between calls
    const task = await receive(restart(), assign);
    expect(task).toMatchObject({ state: 'input-required', text: expect.stringContaining('Shorter setup') });
    expect(await receive(restart(), say(task.id, 'm1', 'approve'))).toMatchObject({ state: 'input-required', text: expect.stringContaining('Waiting for the result') });
    expect(items).toHaveLength(6);
    const end = await receive(restart(), say(task.id, 'm2', 'no (synthetic)'));
    expect(end).toMatchObject({ state: 'completed', text: expect.stringContaining('(made-up data) changed the choice') });
    expect(await getTask(restart(), task.id)).toEqual({ ...end, updatedAt: expect.any(String) });
  });
  it('a message delivered twice acts once, even when "yes" would also answer the next question', async () => {
    const { deps } = await ready();
    const { id } = await receive(deps, assign);
    expect((await receive(deps, assign)).id).toBe(id);
    await receive(deps, say(id, 'm1', 'yes'));
    const again = await receive(deps, say(id, 'm1', 'yes'));
    expect(again.text).toContain('Waiting for the result');
    expect((await only(deps)).status).toBe('running');
  });
  it('sees what people did in the panel without being told', async () => {
    const { deps, experimentId } = await ready();
    const { id } = await receive(deps, assign);
    await approveExperiment(deps, '1', { requestId: 'panel', experimentId, version: 2 });
    expect((await getTask(deps, id)).text).toContain('Waiting for the result');
  });
  it('asks again when a reply is unclear, and changes nothing', async () => {
    const { deps, items } = await ready();
    const { id } = await receive(deps, assign);
    expect((await receive(deps, say(id, 'm1', 'sounds good but wait'))).text).toMatch(/^I did not understand/);
    expect(items).toHaveLength(0);
  });
  it('recommends acting when tests cost too much, and finishes', async () => {
    const { deps } = await ready({}, 60);
    expect(await receive(deps, assign)).toMatchObject({ state: 'completed', text: expect.stringContaining('Act now: Simplify') });
  });
  it('can be cancelled for good without touching the decision, then assigned again', async () => {
    const { deps } = await ready();
    const { id } = await receive(deps, assign);
    expect((await cancelTask(deps, id)).state).toBe('canceled');
    const next = await receive(deps, say(id, 'm1', 'approve'));
    expect(next.id).not.toBe(id);
    expect((await getTask(deps, id)).state).toBe('canceled');
    expect((await only(deps)).status).toBe('proposed');
  });
  it('stops when asked in words, at any stage', async () => {
    const { deps, items } = await ready();
    const { id } = await receive(deps, assign);
    expect((await receive(deps, say(id, 'm1', 'Stop.'))).state).toBe('canceled');
    expect((await getTask(deps, id)).state).toBe('canceled');
    expect(items).toHaveLength(0);
  });
  it('a stop that arrives while a reply is being handled is not lost', async () => {
    const { deps } = await ready();
    const { id } = await receive(deps, assign);
    await Promise.allSettled([receive(deps, say(id, 'm1', 'approve')), cancelTask(deps, id)]);
    expect((await getTask(deps, id)).state).toBe('canceled');
  });
  it('declining starts nothing', async () => {
    const { deps, items } = await ready();
    const { id } = await receive(deps, assign);
    expect(await receive(deps, say(id, 'm1', 'decline'))).toMatchObject({ state: 'completed', text: expect.stringContaining('Best choice today: Simplify') });
    expect(items).toHaveLength(0);
  });
  it('hides tasks from people who cannot see the work item', async () => {
    const { deps } = await ready();
    const { id } = await receive(deps, assign);
    const stranger: Deps = { ...deps, actor: 'user-2', readIssue: async () => { throw new AccessError('no'); } };
    await expect(getTask(stranger, id)).rejects.toThrow(TaskNotFound);
    await expect(cancelTask(stranger, id)).rejects.toThrow(TaskNotFound);
    await expect(getTask(deps, 'task-nope')).rejects.toThrow(TaskNotFound);
  });
  it('someone who may only view gets an explanation, and nothing is created', async () => {
    const { deps, items } = await ready();
    const { id } = await receive(deps, assign);
    expect((await receive({ ...deps, canEdit: async () => false }, say(id, 'm1', 'approve'))).text).toMatch(/permission to edit/);
    expect(items).toHaveLength(0);
  });
});
