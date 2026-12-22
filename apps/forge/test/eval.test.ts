import { describe, expect, it } from 'vitest';
import { scenario } from '../eval/scenarios';
import { perfect, score, strategies } from '../eval/strategies';

describe('benchmark', () => {
  it('gives the same scenario for the same seed, and the same true world at every level of error', () => {
    expect(scenario(7, 1, 20)).toEqual(scenario(7, 1, 20));
    expect(scenario(7, 0, 20).truth).toEqual(scenario(7, 2, 20).truth);
  });
  it('no method beats the perfect planner', () => {
    for (let seed = 1; seed <= 200; seed++) {
      const s = scenario(seed, 1, 5);
      const best = score(s.truth, perfect(s.truth));
      for (const choose of Object.values(strategies)) expect(score(s.truth, choose(s.estimate))).toBeLessThanOrEqual(best + 1e-6);
    }
  });
});
