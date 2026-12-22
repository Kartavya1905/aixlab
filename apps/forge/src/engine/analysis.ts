// Decision analysis: what looks best today, which open question could change that, and how fragile the answer is.
import type { Action, Decision } from '../domain/types';
import { bestAction, expectedUtility, priorBeliefs, valueExperiment } from './decision';

export interface Unknown {
  /** The explanation whose truth is in question. */
  hypothesisId: string;
  /** Points gained on average by learning the answer for certain before choosing. */
  value: number;
  changeProbability: number;
}
export interface PriorSwitch { hypothesisId: string; at: number; toActionId: string }
export interface FragileInput { actionId: string; hypothesisId: string; change: number; toActionId: string }

export interface Analysis {
  bestActionId: string;
  ranking: { actionId: string; utility: number }[];
  /** Expected value of perfect information: no experiment can be worth more than this. */
  perfectInformation: number;
  /** Most valuable first. Questions that cannot change the choice are left out. */
  unknowns: Unknown[];
  priorSwitches: PriorSwitch[];
  fragile: FragileInput[];
}

const EPS = 1e-6;
type Model = Pick<Decision, 'actions' | 'hypotheses'>;

export const isComplete = (d: Model) =>
  d.actions.length >= 2 && d.hypotheses.length >= 2 && d.actions.every((a) => d.hypotheses.every((h) => Number.isFinite(a.utility[h.id])));

/** A hypothetical flawless test of one yes/no question: "is this explanation the true one?" */
function perfectTest(model: Model, hypothesisId: string) {
  return valueExperiment(model, {
    id: hypothesisId, cost: 0, delayCost: 0, downside: 0,
    outcomes: [
      { id: 'yes', likelihood: Object.fromEntries(model.hypotheses.map((h) => [h.id, h.id === hypothesisId ? 1 : 0])) },
      { id: 'no', likelihood: Object.fromEntries(model.hypotheses.map((h) => [h.id, h.id === hypothesisId ? 0 : 1])) },
    ],
  });
}

/** The nearest belief in one explanation at which another action takes the lead, the others keeping their proportions. */
function priorSwitch(model: Model, hypothesisId: string, best: Action): PriorSwitch | null {
  const beliefs = priorBeliefs(model.hypotheses);
  const now = beliefs[hypothesisId]!;
  if (now >= 1 - EPS) return null; // the others have no proportions to keep
  const line = (a: Action) => {
    const onlyThis = a.utility[hypothesisId]!;
    const others = Object.entries(beliefs).reduce((sum, [h, p]) => (h === hypothesisId ? sum : sum + (p / (1 - now)) * a.utility[h]!), 0);
    return { slope: onlyThis - others, start: others };
  };
  const mine = line(best);
  let nearest: PriorSwitch | null = null;
  for (const rival of model.actions) {
    if (rival.id === best.id) continue;
    const theirs = line(rival);
    if (Math.abs(theirs.slope - mine.slope) < EPS) continue;
    const at = (mine.start - theirs.start) / (theirs.slope - mine.slope);
    if (at < 0 || at > 1) continue;
    if (!nearest || Math.abs(at - now) < Math.abs(nearest.at - now)) nearest = { hypothesisId, at, toActionId: rival.id };
  }
  return nearest;
}

/** Single estimates that, if wrong by `change` points (kept within 0 to 100), would change the choice. */
function fragileInputs(model: Model, best: Action, change: number): FragileInput[] {
  const beliefs = priorBeliefs(model.hypotheses);
  const found: FragileInput[] = [];
  for (const action of model.actions) {
    for (const { id: h } of model.hypotheses) {
      // Only lowering the leader or raising a rival can cause a switch.
      const signed = action.id === best.id ? -change : change;
      const value = Math.min(100, Math.max(0, action.utility[h]! + signed));
      const actions = model.actions.map((a) => (a.id === action.id ? { ...a, utility: { ...a.utility, [h]: value } } : a));
      const leader = bestAction(actions, beliefs);
      const bestNow = expectedUtility(actions.find((a) => a.id === best.id)!, beliefs);
      if (leader.utility > bestNow + EPS) found.push({ actionId: action.id, hypothesisId: h, change: signed, toActionId: leader.action.id });
    }
  }
  return found;
}

/** Null until the team has given every number the calculation needs. */
export function analyse(decision: Decision, change = 10): Analysis | null {
  if (!decision.confirmed || !isComplete(decision)) return null;
  const beliefs = priorBeliefs(decision.hypotheses);
  const best = bestAction(decision.actions, beliefs);
  const withPerfectInformation = decision.hypotheses.reduce((sum, h) => sum + h.prior * Math.max(...decision.actions.map((a) => a.utility[h.id]!)), 0);
  // With two explanations, asking about either one is the same question.
  const questions = decision.hypotheses.length === 2 ? decision.hypotheses.slice(0, 1) : decision.hypotheses;
  return {
    bestActionId: best.action.id,
    ranking: decision.actions.map((a) => ({ actionId: a.id, utility: expectedUtility(a, beliefs) })).sort((a, b) => b.utility - a.utility),
    perfectInformation: Math.max(0, withPerfectInformation - best.utility),
    unknowns: questions
      .map((h) => { const v = perfectTest(decision, h.id); return { hypothesisId: h.id, value: v.evsi, changeProbability: v.changeProbability }; })
      .filter((u) => u.value > EPS).sort((a, b) => b.value - a.value),
    priorSwitches: decision.hypotheses.flatMap((h) => priorSwitch(decision, h.id, best.action) ?? []),
    fragile: fragileInputs(decision, best.action, change),
  };
}
