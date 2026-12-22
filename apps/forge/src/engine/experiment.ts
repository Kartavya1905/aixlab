// Experiment engine: compares candidates in one utility unit and may reject them all.
import type { Decision } from '../domain/types';
import { bestAction, ModelError, priorBeliefs, valueExperiment, type Candidate, type ExperimentValue } from './decision';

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
