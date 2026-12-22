// Experiment engine: compares candidate tests in the decision's own points, and may reject them all.
import type { Decision, Experiment, EXPERIMENT_KINDS } from '../domain/types';
import { isComplete } from './analysis';
import { bestAction, ModelError, priorBeliefs, update, valueExperiment, type Candidate, type ExperimentValue } from './decision';

export type Recommendation =
  | { kind: 'experiment'; experiment: Candidate; value: ExperimentValue; ranked: ExperimentValue[] }
  | { kind: 'act-now'; actionId: string; ranked: ExperimentValue[] };

export function recommend(decision: Decision, candidates: Candidate[]): Recommendation {
  if (!decision.confirmed || !decision.objective) {
    throw new ModelError('Confirm the objective and actions before comparing experiments');
  }
  const ranked = candidates
    .map((c) => valueExperiment(decision, c))
    .sort((a, b) => b.netValue - a.netValue || a.experimentId.localeCompare(b.experimentId));
  const top = ranked[0];
  if (!top || top.netValue <= 0) {
    return { kind: 'act-now', actionId: bestAction(decision.actions, priorBeliefs(decision.hypotheses)).action.id, ranked };
  }
  return { kind: 'experiment', experiment: candidates.find((c) => c.id === top.experimentId)!, value: top, ranked };
}

/** What each kind of test can and cannot show. Fixed text, never written by a model. */
export const CAUSAL_LIMITS: Record<(typeof EXPERIMENT_KINDS)[number], string> = {
  controlled: 'Can show cause and effect, if people are assigned at random and enough take part.',
  interview: 'Shows what people say and why. It cannot prove a cause, and a few people may not speak for everyone.',
  messaging: 'Shows which wording gets a better response, if people see one at random. It does not show long-term effects.',
  operational: 'Compares before and after. Something else that changed at the same time could explain the difference.',
  observational: 'Shows what happens together. It cannot show that one thing causes the other.',
};

/** Identifies the exact explanations that estimates belong to. FNV-1a: a change detector, not a security measure. */
export function basisOf(decision: Pick<Decision, 'hypotheses'>): string {
  let hash = 0xcbf29ce484222325n;
  for (const char of JSON.stringify(decision.hypotheses.map((h) => [h.id, h.statement]))) {
    hash = BigInt.asUintN(64, (hash ^ BigInt(char.codePointAt(0)!)) * 0x100000001b3n);
  }
  return hash.toString(16);
}

/** Null when the numbers are missing or were given for explanations that have since changed. */
export function toCandidate(decision: Decision, experiment: Experiment): Candidate | null {
  const e = experiment.estimate;
  if (!e || e.basis !== basisOf(decision)) return null;
  const no = Object.fromEntries(Object.entries(e.chanceOfYes).map(([h, p]) => [h, 1 - p]));
  return {
    id: experiment.id, cost: e.cost, delayCost: e.delayCost, downside: e.downside,
    outcomes: [{ id: 'yes', likelihood: e.chanceOfYes }, { id: 'no', likelihood: no }],
  };
}

export interface Advice {
  kind: 'experiment' | 'act-now';
  experimentId: string | null;
  ranked: ExperimentValue[];
  /** For the recommended test: which option each result would lead to. */
  plan: { outcomeId: string; probability: number; actionId: string }[];
}

/** Null until the decision and at least one test have numbers. */
export function compare(decision: Decision, experiments: Experiment[]): Advice | null {
  if (!decision.confirmed || !isComplete(decision)) return null;
  const candidates = experiments.filter((e) => e.status === 'proposed').flatMap((e) => toCandidate(decision, e) ?? []);
  if (!candidates.length) return null;
  const result = recommend(decision, candidates);
  if (result.kind === 'act-now') return { kind: 'act-now', experimentId: null, ranked: result.ranked, plan: [] };
  const beliefs = priorBeliefs(decision.hypotheses);
  return {
    kind: 'experiment', experimentId: result.experiment.id, ranked: result.ranked,
    plan: result.experiment.outcomes.map((o) => {
      const { probability, posterior } = update(beliefs, o.likelihood);
      return { outcomeId: o.id, probability, actionId: bestAction(decision.actions, posterior).action.id };
    }),
  };
}
