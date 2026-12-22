// Ways to choose the next test. Each sees only the team's estimates, and is scored in the hidden true world.
import { bestAction, priorBeliefs, update, valueExperiment, type Candidate } from '../src/engine/decision';
import { recommend } from '../src/engine/experiment';
import type { World } from './scenarios';

/** What to do: act at once, or run a test and act on its result. */
export interface Plan { testId: string | null; now: string; yes: string; no: string }
export type Strategy = (w: World) => Plan;

const beliefsOf = (w: World) => priorBeliefs(w.model.hypotheses);
/** Best actions after a chosen test, by Bayes' rule. Shared, so strategies differ only in which test they pick. */
function planFor(w: World, test: Candidate | null): Plan {
  const now = bestAction(w.model.actions, beliefsOf(w)).action.id;
  const after = (i: number) => (test ? bestAction(w.model.actions, update(beliefsOf(w), test.outcomes[i]!.likelihood).posterior).action.id : now);
  return { testId: test?.id ?? null, now, yes: after(0), no: after(1) };
}
const top = <T>(items: T[], score: (item: T) => number) => items.reduce((a, b) => (score(b) > score(a) ? b : a));
const value = (w: World, t: Candidate) => valueExperiment(w.model, t);

const entropy = (b: Record<string, number>) => -Object.values(b).reduce((s, p) => s + (p > 0 ? p * Math.log2(p) : 0), 0);
export const informationGain = (w: World, t: Candidate) =>
  entropy(beliefsOf(w)) - t.outcomes.reduce((s, o) => { const u = update(beliefsOf(w), o.likelihood); return s + u.probability * entropy(u.posterior); }, 0);

export const strategies: Record<string, Strategy> = {
  AIxLab: (w) => { const r = recommend(w.model, w.tests); return planFor(w, r.kind === 'experiment' ? r.experiment : null); },
  'Highest information gain': (w) => planFor(w, top(w.tests, (t) => informationGain(w, t))),
  'Lowest cost': (w) => planFor(w, top(w.tests, (t) => -t.cost)),
  'Always act now': (w) => planFor(w, null),
};
/** AIxLab with one part removed. */
export const ablations: Record<string, Strategy> = {
  'AIxLab without costs': (w) => { const t = top(w.tests, (x) => value(w, x).evsi); return planFor(w, value(w, t).evsi > 0 ? t : null); },
  'AIxLab without “act now”': (w) => planFor(w, top(w.tests, (t) => value(w, t).netValue)),
};

/** Average points earned in the true world, after paying for the test. Exact, no sampling. */
export function score(truth: World, plan: Plan): number {
  const test = truth.tests.find((t) => t.id === plan.testId);
  const utility = (id: string, h: string) => truth.model.actions.find((a) => a.id === id)!.utility[h]!;
  return truth.model.hypotheses.reduce((total, h) => {
    if (!test) return total + h.prior * utility(plan.now, h.id);
    const yes = test.outcomes[0]!.likelihood[h.id]!;
    return total + h.prior * (yes * utility(plan.yes, h.id) + (1 - yes) * utility(plan.no, h.id));
  }, 0) - (test?.cost ?? 0);
}
/** The best any method could do: AIxLab's rule, given the true numbers. */
export const perfect = (truth: World) => strategies.AIxLab!(truth);
