import { describe, expect, it } from 'vitest';
import type { Decision, Finding } from '../src/domain/types';
import { bestAction, priorBeliefs, valueExperiment, type Candidate } from '../src/engine/decision';
import { recommend } from '../src/engine/experiment';
import { assessReuse } from '../src/engine/finding';
import { advance } from '../src/agent/coordinator';

const claim = { statement: 's', prediction: 'p', observable: '', assumptions: [], supporting: [], conflicting: [] };
const decision: Decision = {
  schema: 3, version: 1, unknowns: [], proposal: null, id: 'd', issueId: '1', issueKey: 'X-1', question: 'q', objective: { statement: 'o', utilityUnit: 'points' }, confirmed: true, evidence: [], createdAt: '', updatedAt: '',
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

describe('finding reuse', () => {
  const context = { population: 'New users', mechanism: 'Onboarding complexity', metric: 'Activation' };
  const finding: Finding = { schema: 3, version: 1, synthetic: false, id: 'f', decisionId: 'd', claim: '', outcome: 'supported', context, observedAt: '2026-11-01' };
  const now = new Date('2026-12-22');
  it('labels by compatibility', () => {
    expect(assessReuse(finding, context, now).label).toBe('Likely reusable');
    expect(assessReuse(finding, { ...context, population: 'Enterprise' }, now).label).toBe('Needs lightweight validation');
    expect(assessReuse(finding, { ...context, mechanism: 'Pricing' }, now).label).toBe('Insufficient evidence');
    expect(assessReuse({ ...finding, outcome: 'inconclusive' }, context, now).label).toBe('Insufficient evidence');
  });
});

describe('workflow', () => {
  it('runs to completion, cancels, and blocks skipped steps', () => {
    const path = ['prepared', 'objective-confirmed', 'experiment-recommended', 'approved', 'result-submitted', 'learning-published'] as const;
    expect(path.reduce((s, e) => advance(s, e), 'context-requested' as ReturnType<typeof advance>)).toBe('completed');
    expect(advance('running', 'cancel')).toBe('cancelled');
    expect(() => advance('evaluating', 'approved')).toThrow(/not allowed/);
    expect(() => advance('completed', 'cancel')).toThrow(/not allowed/);
  });
});
