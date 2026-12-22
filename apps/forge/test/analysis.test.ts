import { describe, expect, it } from 'vitest';
import type { Decision } from '../src/domain/types';
import { analyse } from '../src/engine/analysis';
import { bestAction, priorBeliefs, update, valueExperiment, type Candidate } from '../src/engine/decision';

function decision(priors: number[], utilities: number[][]): Decision {
  return {
    schema: 4, version: 1, id: 'd', issueId: '1', issueKey: 'X-1', question: 'q', objective: { statement: 'o', utilityUnit: 'points' },
    confirmed: true, proposal: null, unknowns: [], evidence: [], createdAt: '', updatedAt: '',
    hypotheses: priors.map((prior, i) => ({ id: `h${i}`, statement: `H${i}`, prediction: 'p', observable: '', assumptions: [], supporting: [], conflicting: [], prior, priorSource: 'elicited' })),
    actions: utilities.map((row, i) => ({ id: `a${i}`, name: `A${i}`, utility: Object.fromEntries(row.map((u, j) => [`h${j}`, u])) })),
  };
}
const worked = decision([0.6, 0.4], [[100, 20], [30, 90]]);

describe('analysis', () => {
  it('matches hand calculation on the worked example', () => {
    const a = analyse(worked)!;
    expect(a.bestActionId).toBe('a0');
    expect(a.perfectInformation).toBeCloseTo(28, 9); // 0.6*100 + 0.4*90 - 68
    expect(a.unknowns).toHaveLength(1);
    expect(a.unknowns[0]!.value).toBeCloseTo(28, 9);
    expect(a.unknowns[0]!.changeProbability).toBeCloseTo(0.4, 9);
    // 80p + 20 = 90 - 60p, so p = 0.5
    expect(a.priorSwitches.map((s) => [s.hypothesisId, Number(s.at.toFixed(9)), s.toActionId])).toEqual([['h0', 0.5, 'a1'], ['h1', 0.5, 'a1']]);
    expect(a.fragile).toEqual([]); // the lead is 14; a 10 point error moves it by 6 at most
  });
  it('says act now when one action wins whatever is true', () => {
    const a = analyse(decision([0.5, 0.5], [[90, 80], [40, 70]]))!;
    expect(a).toMatchObject({ bestActionId: 'a0', perfectInformation: 0, unknowns: [], priorSwitches: [] });
  });
  it('picks the question that matters, not the most uncertain one', () => {
    // h0 and h1 are equally likely but lead to the same action. h2 is less likely but decides the choice.
    const a = analyse(decision([0.4, 0.4, 0.2], [[80, 80, 0], [50, 50, 100]]))!;
    expect(a.unknowns[0]!.hypothesisId).toBe('h2');
    expect(a.unknowns[0]!.value).toBeCloseTo(20, 9);
    // Ruling h0 out leaves h1 2/3 and h2 1/3: a1 averages 66.67 against 53.33, a gain of 13.33 seen 60% of the time.
    expect(a.unknowns.find((u) => u.hypothesisId === 'h0')!.value).toBeCloseTo(8, 9);
  });
  it('flags an estimate the choice depends on', () => {
    expect(analyse(decision([0.5, 0.5], [[60, 50], [50, 56]]))!.fragile.length).toBeGreaterThan(0);
  });
  it('waits for confirmation and for every number', () => {
    expect(analyse({ ...worked, confirmed: false })).toBeNull();
    expect(analyse(decision([0.5, 0.5], [[1, 2], [3]]))).toBeNull();
  });
});

describe('laws that must hold for any decision (500 seeded random cases)', () => {
  let seed = 20261222;
  const random = () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };
  const shares = (n: number) => { const raw = Array.from({ length: n }, () => random() + 0.01); const sum = raw.reduce((a, b) => a + b); return raw.map((r) => r / sum); };
  const between = (lo: number, hi: number) => lo + Math.floor(random() * (hi - lo + 1));

  it('information never hurts, never beats perfect information, and beliefs average back to the prior', () => {
    for (let n = 0; n < 500; n++) {
      const k = between(2, 5);
      const d = decision(shares(k), Array.from({ length: between(2, 5) }, () => Array.from({ length: k }, () => between(0, 100))));
      const outcomes = between(2, 4);
      const table = Array.from({ length: k }, () => shares(outcomes));
      const e: Candidate = { id: 'e', cost: 0, delayCost: 0, downside: 0, outcomes: Array.from({ length: outcomes }, (_, o) => ({ id: `o${o}`, likelihood: Object.fromEntries(table.map((row, h) => [`h${h}`, row[o]!])) })) };
      const beliefs = priorBeliefs(d.hypotheses);
      const a = analyse(d)!;
      const v = valueExperiment(d, e);
      const rawGain = v.utilityWithInformation - bestAction(d.actions, beliefs).utility;
      expect(rawGain).toBeGreaterThan(-1e-6); // before the engine clamps rounding error to zero
      expect(v.evsi).toBeLessThanOrEqual(a.perfectInformation + 1e-6);
      for (const u of a.unknowns) expect(u.value).toBeLessThanOrEqual(a.perfectInformation + 1e-6);
      for (const h of d.hypotheses) {
        const average = e.outcomes.reduce((sum, o) => { const r = update(beliefs, o.likelihood); return sum + r.probability * r.posterior[h.id]!; }, 0);
        expect(average).toBeCloseTo(h.prior, 9);
      }
    }
  });
});
