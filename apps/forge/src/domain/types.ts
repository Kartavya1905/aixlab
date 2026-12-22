// AIxLab domain model: Decision -> Unknown -> Experiment -> Learning.
// Pure types only; nothing here may import Forge.

/** Where a number came from. Shown to users so guesses never look like measurements. */
export type InputSource = 'assumed' | 'elicited' | 'estimated' | 'measured';

export interface Evidence {
  id: string;
  source: 'jira' | 'confluence' | 'graph';
  title: string;
  url: string;
}

/** A competing explanation. Priors across a decision's hypotheses sum to 1. */
export interface Hypothesis {
  id: string;
  statement: string;
  prior: number;
  priorSource: InputSource;
}

/** Something the team could do, with its utility if each hypothesis is true. */
export interface Action {
  id: string;
  name: string;
  utility: Record<string, number>;
}

export interface Experiment {
  id: string;
  name: string;
  /** likelihood[hypothesisId] = P(this outcome | hypothesis). */
  outcomes: { id: string; likelihood: Record<string, number> }[];
  cost: number;
  delayCost: number;
  downside: number;
}

export interface Decision {
  id: string;
  issueId: string;
  issueKey: string;
  question: string;
  objective: string | null;
  /** Quantitative optimization is refused until the user has confirmed these. */
  confirmed: boolean;
  actions: Action[];
  hypotheses: Hypothesis[];
  evidence: Evidence[];
  createdAt: string;
  updatedAt: string;
}

export interface Applicability {
  population: string;
  mechanism: string;
  metric: string;
}

export interface Finding {
  id: string;
  decisionId: string;
  claim: string;
  outcome: 'supported' | 'contradicted' | 'inconclusive';
  context: Applicability;
  observedAt: string;
}
