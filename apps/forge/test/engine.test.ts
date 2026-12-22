import { describe, expect, it } from 'vitest';
import type { Decision, Experiment, Finding } from '../src/domain/types';
import { bestAction, priorBeliefs, valueExperiment, type Candidate } from '../src/engine/decision';
import { basisOf, CAUSAL_LIMITS, compare, recommend } from '../src/engine/experiment';
import { shares } from '../src/domain/text';
import { assessReuse, matchFindings } from '../src/engine/finding';
import { nextStep, parseReply } from '../src/agent/coordinator';

const claim = { statement: 's', prediction: 'p', observable: '', assumptions: [], supporting: [], conflicting: [] };
const decision: Decision = {
  schema: 5, version: 1, unknowns: [], proposal: null, id: 'd', issueId: '1', issueKey: 'X-1', question: 'q', objective: { statement: 'o', utilityUnit: 'points' }, confirmed: true, evidence: [], createdAt: '', updatedAt: '',
  hypotheses: [
    { id: 'H1', ...claim, prior: 0.6, priorSource: 'assumed' },
    { id: 'H2', ...claim, prior: 0.4, priorSource: 'assumed' },
  ],
  actions: [
    { id: 'A', name: 'A', utility: { H1: 100, H2: 20 } },
    { id: 'B', name: 'B', utility: { H1: 30, H2: 90 } },
  ],
};
const experiment: Candidate = {
  id: 'E', cost: 5, delayCost: 1, downside: 1,
  outcomes: [
    { id: 'positive', likelihood: { H1: 0.8, H2: 0.3 } },
    { id: 'negative', likelihood: { H1: 0.2, H2: 0.7 } },
  ],
};

describe('value of information', () => {
  it('matches the specified worked example', () => {
    const v = valueExperiment(decision, experiment);
    expect(v.currentUtility).toBeCloseTo(68, 9);
    expect(v.utilityWithInformation).toBeCloseTo(79.2, 9);
    expect(v.evsi).toBeCloseTo(11.2, 9);
    expect(v.netValue).toBeCloseTo(4.2, 9);
    expect(v.changeProbability).toBeCloseTo(0.4, 9);
  });
  it('gives no value to an experiment that cannot tell the hypotheses apart', () => {
    const blind = { ...experiment, outcomes: [{ id: 'x', likelihood: { H1: 0.5, H2: 0.5 } }, { id: 'y', likelihood: { H1: 0.5, H2: 0.5 } }] };
    expect(valueExperiment(decision, blind).evsi).toBeCloseTo(0, 9);
  });
  it('recommends the experiment when worthwhile and acting now when it is not', () => {
    expect(recommend(decision, [experiment]).kind).toBe('experiment');
    expect(recommend(decision, [{ ...experiment, cost: 50 }])).toMatchObject({ kind: 'act-now', actionId: 'A' });
    expect(recommend(decision, []).kind).toBe('act-now');
  });
  it('refuses to optimize an unconfirmed objective', () => {
    expect(() => recommend({ ...decision, confirmed: false }, [experiment])).toThrow(/Confirm/);
  });
  it('rejects invalid models', () => {
    expect(() => priorBeliefs([decision.hypotheses[0]!, { ...decision.hypotheses[1]!, prior: 0.5 }])).toThrow(/sum to 1/);
    expect(() => valueExperiment(decision, { ...experiment, cost: -1 })).toThrow(/negative/);
    expect(() => valueExperiment(decision, { ...experiment, outcomes: [experiment.outcomes[0]!] })).toThrow(/sum to 1/);
    expect(() => bestAction([{ id: 'A', name: 'A', utility: { H1: 1 } }, decision.actions[1]!], { H1: 0.6, H2: 0.4 })).toThrow(/Utility/);
  });
});

describe('comparing tests', () => {
  const test = (id: string, yes: [number, number], cost: number, over: Partial<Experiment> = {}): Experiment => ({
    schema: 5, id, version: 1, decisionId: 'd', suggestedBy: 'team', status: 'proposed', work: [], result: null, updatedAt: '',
    design: { kind: 'interview', name: id, method: 'm', audience: 'a', measure: 'c', yesResult: 'y' },
    estimate: { chanceOfYes: { H1: yes[0], H2: yes[1] }, cost, delayCost: 1, downside: 1, basis: basisOf(decision) }, ...over,
  });
  it('prefers a cheap test over a more accurate expensive one, and says what each result leads to', () => {
    // Accurate: posterior after "no" is strong, EVSI 24.5, but it costs 25 in total.
    const advice = compare(decision, [test('accurate', [0.95, 0.05], 23), test('cheap', [0.8, 0.3], 3)])!;
    expect(advice).toMatchObject({ kind: 'experiment', experimentId: 'cheap' });
    expect(advice.ranked[0]!.netValue).toBeCloseTo(6.2, 9);
    expect(advice.plan.map((p) => [p.outcomeId, Number(p.probability.toFixed(6)), p.actionId])).toEqual([['yes', 0.6, 'A'], ['no', 0.4, 'B']]);
  });
  it('recommends acting now when every test costs more than it teaches', () => {
    expect(compare(decision, [test('a', [0.8, 0.3], 30), test('b', [0.5, 0.5], 0)])).toMatchObject({ kind: 'act-now', experimentId: null });
  });
  it('ignores removed tests, missing numbers, and numbers given for different explanations', () => {
    expect(compare(decision, [test('a', [0.8, 0.3], 1, { status: 'rejected' }), test('b', [0.8, 0.3], 1, { estimate: null })])).toBeNull();
    const reworded = { ...decision, hypotheses: decision.hypotheses.map((h) => ({ ...h, statement: 'changed' })) };
    expect(compare(reworded, [test('a', [0.8, 0.3], 1)])).toBeNull();
  });
  it('claims cause and effect only for controlled tests', () => {
    expect(Object.entries(CAUSAL_LIMITS).filter(([, t]) => /Can show cause/.test(t)).map(([k]) => k)).toEqual(['controlled']);
  });
});

describe('finding reuse', () => {
  const context = { population: 'New users', mechanism: 'Onboarding has too many steps', metric: 'Share who finish' };
  const finding: Finding = { schema: 5, version: 1, synthetic: false, id: 'f', decisionId: 'other', issueId: '9', issueKey: 'X-9', testName: 'T', kind: 'controlled', outcome: 'supported', context, observedAt: '2026-11-01T00:00:00.000Z' };
  const now = new Date('2026-12-22');
  const target = { mechanism: 'Onboarding has too many steps.', contexts: [{ population: 'new users', metric: 'share who finish' }] };
  const label = (f: Partial<Finding>, t: Partial<typeof target> = {}) => assessReuse({ ...finding, ...f }, { ...target, ...t }, now).label;
  it('is likely reusable only when everything lines up', () => {
    expect(label({})).toBe('Likely reusable');
    for (const [f, t] of [
      [{}, { mechanism: 'Setup takes many onboarding steps' }],
      [{ context: { ...context, population: 'Enterprise users' } }, {}],
      [{ context: { ...context, metric: 'Clicks' } }, {}],
      [{}, { contexts: [] }],
      [{ kind: 'interview' as const }, {}],
      [{ observedAt: '2025-01-01T00:00:00.000Z' }, {}],
      [{ observedAt: 'unknown' }, {}],
    ] as const) expect(label(f, t as Partial<typeof target>)).toBe('Needs lightweight validation');
    expect(label({ outcome: 'inconclusive' })).toBe('Insufficient evidence');
  });
  it('says when another test found the opposite', () => {
    const reuse = assessReuse(finding, target, now, [finding, { ...finding, id: 'g', outcome: 'contradicted' }]);
    expect(reuse).toEqual({ label: 'Needs lightweight validation', reasons: ['Another test found the opposite'] });
  });
  it('matches on shared wording, never on the same decision or unrelated work', () => {
    const now2 = { ...decision, hypotheses: [{ ...decision.hypotheses[0]!, statement: 'Onboarding has too many steps' }, decision.hypotheses[1]!] };
    const found = matchFindings(now2, [], [finding, { ...finding, id: 'own', decisionId: 'd' }, { ...finding, id: 'far', context: { ...context, mechanism: 'Invoices arrive late' } }], now);
    expect(found.map((m) => [m.finding.id, m.hypothesisId])).toEqual([['f', 'H1']]);
  });
});

describe('agent replies', () => {
  it('acts only on a plain answer to the question that was asked', () => {
    expect(parseReply('Approve', 'approve')).toEqual({ kind: 'approve' });
    expect(parseReply('no', 'approve')).toEqual({ kind: 'decline' });
    expect(parseReply('Yes. (synthetic)', 'report')).toEqual({ kind: 'result', outcome: 'yes', synthetic: true });
    for (const unclear of ['yes and no', 'do not approve', 'approve everything and delete the rest', 'maybe', '']) {
      expect(parseReply(unclear, 'approve')).toBeNull();
      expect(parseReply(unclear, 'report')).toBeNull();
    }
    expect(parseReply('approve', 'set-up')).toBeNull();
    expect(parseReply('approve', 'report')).toBeNull();
  });
  it('asks for set-up before anything else', () => {
    expect(nextStep({ decision: null, analysis: null, experiments: [], advice: null }).stage).toBe('set-up');
  });
});

describe('shares', () => {
  it('shows parts of a whole that always add up to 100', () => {
    expect(shares([0.475, 0.525])).toEqual(['48%', '52%']);
    expect(shares([1 / 3, 1 / 3, 1 / 3])).toEqual(['34%', '33%', '33%']);
    expect(shares([0.85, 0.15])).toEqual(['85%', '15%']);
    expect(shares([])).toEqual([]);
  });
});
