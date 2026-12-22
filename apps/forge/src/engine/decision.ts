// Decision engine: deterministic expected utility, Bayes and value of information.
import type { Action, Decision, Hypothesis } from '../domain/types';

/** The part of an experiment the math needs. */
export interface Candidate {
  id: string;
  /** likelihood[hypothesisId] = P(this outcome | hypothesis). */
  outcomes: { id: string; likelihood: Record<string, number> }[];
  cost: number;
  delayCost: number;
  downside: number;
}
type Beliefs = Record<string, number>;
type Model = Pick<Decision, 'actions' | 'hypotheses'>;
const EPS = 1e-6;

export class ModelError extends Error {}

function requireFinite(value: number | undefined, what: string): number {
  if (value === undefined || !Number.isFinite(value)) throw new ModelError(`${what} must be a number`);
  return value;
}

export function priorBeliefs(hypotheses: Hypothesis[]): Beliefs {
  if (hypotheses.length < 2) throw new ModelError('At least two hypotheses are needed');
  let sum = 0;
  const beliefs: Beliefs = {};
  for (const h of hypotheses) {
    const p = requireFinite(h.prior, `Prior for ${h.id}`);
    if (p < 0 || p > 1) throw new ModelError(`Prior for ${h.id} must be between 0 and 1`);
    if (h.id in beliefs) throw new ModelError(`Duplicate hypothesis ${h.id}`);
    beliefs[h.id] = p;
    sum += p;
  }
  if (Math.abs(sum - 1) > EPS) throw new ModelError('Priors must sum to 1');
  return beliefs;
}

export function expectedUtility(action: Action, beliefs: Beliefs): number {
  return Object.entries(beliefs).reduce(
    (total, [h, p]) => total + p * requireFinite(action.utility[h], `Utility of ${action.id} under ${h}`),
    0,
  );
}

/** Highest expected utility; ties go to the first listed action so results are reproducible. */
export function bestAction(actions: Action[], beliefs: Beliefs): { action: Action; utility: number } {
  if (actions.length < 2) throw new ModelError('At least two actions are needed');
  const scored = actions.map((action) => ({ action, utility: expectedUtility(action, beliefs) }));
  return scored.reduce((best, next) => (next.utility > best.utility + EPS ? next : best));
}

function checkExperiment(experiment: Candidate, beliefs: Beliefs): void {
  for (const [name, value] of Object.entries({
    cost: experiment.cost, delayCost: experiment.delayCost, downside: experiment.downside,
  })) {
    if (requireFinite(value, name) < 0) throw new ModelError(`${name} cannot be negative`);
  }
  for (const h of Object.keys(beliefs)) {
    let sum = 0;
    for (const o of experiment.outcomes) {
      const p = requireFinite(o.likelihood[h], `P(${o.id} | ${h})`);
      if (p < 0 || p > 1) throw new ModelError(`P(${o.id} | ${h}) must be between 0 and 1`);
      sum += p;
    }
    if (Math.abs(sum - 1) > EPS) throw new ModelError(`Outcome likelihoods under ${h} must sum to 1`);
  }
}

/** Bayes' rule. Returns the outcome's total probability and the updated beliefs. */
export function update(beliefs: Beliefs, likelihood: Record<string, number>) {
  const joint = Object.entries(beliefs).map(([h, p]) => [h, p * requireFinite(likelihood[h], `Likelihood under ${h}`)] as const);
  const probability = joint.reduce((sum, [, p]) => sum + p, 0);
  if (probability <= 0) return { probability: 0, posterior: beliefs };
  return { probability, posterior: Object.fromEntries(joint.map(([h, p]) => [h, p / probability])) as Beliefs };
}

export interface ExperimentValue {
  experimentId: string;
  currentUtility: number;
  utilityWithInformation: number;
  evsi: number;
  netValue: number;
  /** Probability that the result changes which action is preferred. */
  changeProbability: number;
}

export function valueExperiment(model: Model, experiment: Candidate): ExperimentValue {
  const beliefs = priorBeliefs(model.hypotheses);
  checkExperiment(experiment, beliefs);
  const current = bestAction(model.actions, beliefs);
  let withInfo = 0;
  let changeProbability = 0;
  for (const outcome of experiment.outcomes) {
    const { probability, posterior } = update(beliefs, outcome.likelihood);
    if (probability === 0) continue;
    const best = bestAction(model.actions, posterior);
    withInfo += probability * best.utility;
    // Switch only counts when it is strictly better than staying put.
    if (best.utility > expectedUtility(current.action, posterior) + EPS) changeProbability += probability;
  }
  const evsi = Math.max(0, withInfo - current.utility); // negative only through rounding
  return {
    experimentId: experiment.id,
    currentUtility: current.utility,
    utilityWithInformation: withInfo,
    evsi,
    netValue: evsi - experiment.cost - experiment.delayCost - experiment.downside,
    changeProbability,
  };
}
