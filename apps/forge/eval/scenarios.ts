// Synthetic scenarios. Each has a hidden true world, and the team's imperfect estimates of it. The seed fixes everything.
import type { Candidate } from '../src/engine/decision';
import type { Decision } from '../src/domain/types';

export interface World { model: Decision; tests: Candidate[] }
export interface Scenario { id: number; truth: World; estimate: World }

/** Mulberry32: small, seeded and identical on every machine. */
export function random(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const gauss = (r: () => number) => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r());
const normalise = (xs: number[]) => { const sum = xs.reduce((a, b) => a + b, 0); return xs.map((x) => x / sum); };
const clamp = (x: number, low: number, high: number) => Math.min(high, Math.max(low, x));

function world(priors: number[], utility: number[][], chance: number[][], costs: number[]): World {
  const ids = priors.map((_, i) => `h${i + 1}`);
  const by = (xs: number[]) => Object.fromEntries(ids.map((id, i) => [id, xs[i]!]));
  return {
    model: {
      schema: 5, version: 1, id: 'd', issueId: '1', issueKey: 'S-1', question: 'q', objective: { statement: 'o', utilityUnit: 'points' }, confirmed: true,
      unknowns: [], proposal: null, evidence: [], createdAt: '', updatedAt: '',
      hypotheses: priors.map((prior, i) => ({ id: ids[i]!, statement: `Explanation ${i + 1}`, prediction: 'p', observable: '', assumptions: [], supporting: [], conflicting: [], prior, priorSource: 'assumed' })),
      actions: utility.map((u, i) => ({ id: `a${i + 1}`, name: `Option ${i + 1}`, utility: by(u) })),
    },
    tests: chance.map((yes, i) => ({
      id: `t${i + 1}`, cost: costs[i]!, delayCost: 0, downside: 0,
      outcomes: [{ id: 'yes', likelihood: by(yes) }, { id: 'no', likelihood: by(yes.map((p) => 1 - p)) }],
    })),
  };
}

/** `error` is how wrong the team is: 0 is exactly right, 1 is typically off by about 10 score points and a noticeable shift in chances. */
/** `dearest` is the highest price of a test, in points. */
export function scenario(seed: number, error: number, dearest: number): Scenario {
  const r = random(seed * 7919 + 17);
  const count = r() < 0.5 ? 2 : 3;
  const list = <T>(n: number, make: (i: number) => T) => Array.from({ length: n }, (_, i) => make(i));
  const priors = normalise(list(count, () => 0.15 + r()));
  const utility = list(r() < 0.5 ? 2 : 3, () => list(count, () => Math.round(r() * 100)));
  const chance = list(3, () => list(count, () => clamp(r(), 0.05, 0.95)));
  const costs = list(3, () => Math.round(r() * dearest * 10) / 10);
  // Drawn after the truth, so the same seed has the same true world at every level of error.
  const wrongChance = (p: number) => { const odds = (p / (1 - p)) * Math.exp(0.6 * error * gauss(r)); return clamp(odds / (1 + odds), 0.01, 0.99); };
  const estimate = world(
    normalise(priors.map((p) => p * Math.exp(0.4 * error * gauss(r)))),
    utility.map((row) => row.map((u) => clamp(u + 10 * error * gauss(r), 0, 100))),
    chance.map((row) => row.map(wrongChance)), costs,
  );
  return { id: seed, truth: world(priors, utility, chance, costs), estimate };
}
