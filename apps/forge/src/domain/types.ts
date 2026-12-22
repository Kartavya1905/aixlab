// AIxLab domain model: Decision -> Unknown -> Experiment -> Learning.
// Schemas validate every write and every read; the TypeScript types are derived from them.
import { z } from 'zod';

/** Current stored data format. Raise it together with a step in store/migrations.ts. */
export const SCHEMA = 2;

const id = z.string().regex(/^[A-Za-z0-9:_-]{1,120}$/);
const text = (max: number) => z.string().trim().min(1).max(max);
const probability = z.number().min(0).max(1);
const timestamp = z.iso.datetime();
const uniqueIds = (items: { id: string }[]) => new Set(items.map((i) => i.id)).size === items.length;
const sumsToOne = (values: number[]) => Math.abs(values.reduce((a, b) => a + b, 0) - 1) < 1e-6;

/** Where a number came from. Shown to users so guesses never look like measurements. */
export const inputSource = z.enum(['assumed', 'elicited', 'estimated', 'measured']);

/** A pointer to evidence. Titles stay out of storage; each viewer loads them with their own permissions. */
export const evidenceRef = z.object({ id: z.string().min(1).max(300) });
/** A competing explanation. */
export const hypothesis = z.object({ id, statement: text(500), prior: probability, priorSource: inputSource });
/** Something the team could do, with its utility if each hypothesis is true. */
export const action = z.object({ id, name: text(200), utility: z.record(id, z.number()) });
export const objective = z.object({ statement: text(500), utilityUnit: text(60) });
/** An uncertainty that could change which action is preferred. */
export const consequentialUnknown = z.object({
  id, question: text(500), hypothesisIds: z.array(id).min(2), status: z.enum(['open', 'resolved']),
});

const record = { schema: z.literal(SCHEMA), id, version: z.number().int().min(1) };

export const decision = z.object({
  ...record, issueId: id, issueKey: text(50), question: text(500),
  objective: objective.nullable(),
  confirmed: z.boolean(),
  actions: z.array(action).max(10).refine(uniqueIds, 'Action ids must be unique'),
  hypotheses: z.array(hypothesis).max(5).refine(uniqueIds, 'Hypothesis ids must be unique'),
  unknowns: z.array(consequentialUnknown).max(10),
  evidence: z.array(evidenceRef).max(100),
  createdAt: timestamp, updatedAt: timestamp,
}).superRefine((d, ctx) => {
  const known = new Set(d.hypotheses.map((h) => h.id));
  const fail = (message: string) => ctx.addIssue({ code: 'custom', message });
  if (d.hypotheses.length && !sumsToOne(d.hypotheses.map((h) => h.prior))) fail('Priors must sum to 1');
  if (d.actions.some((a) => Object.keys(a.utility).some((h) => !known.has(h)))) fail('A utility refers to an unknown hypothesis');
  if (d.unknowns.some((u) => u.hypothesisIds.some((h) => !known.has(h)))) fail('An unknown refers to a missing hypothesis');
  if (d.confirmed && (!d.objective || d.actions.length < 2)) fail('A confirmed decision needs an objective and two actions');
});

export const experimentResult = z.object({
  outcomeId: id.nullable(), // null = inconclusive
  source: inputSource, synthetic: z.boolean(), note: z.string().max(2000), recordedAt: timestamp,
});
export const experiment = z.object({
  ...record, decisionId: id, name: text(200),
  /** likelihood[hypothesisId] = P(this outcome | hypothesis). */
  outcomes: z.array(z.object({ id, likelihood: z.record(id, probability) })).min(2).max(10).refine(uniqueIds, 'Outcome ids must be unique'),
  cost: z.number().min(0), delayCost: z.number().min(0), downside: z.number().min(0),
  status: z.enum(['proposed', 'approved', 'rejected', 'running', 'finished']),
  result: experimentResult.nullable(), updatedAt: timestamp,
});

/** Where a finding was observed; decides whether it may be reused elsewhere. */
export const applicability = z.object({ population: text(200), mechanism: text(200), metric: text(200) });
export const finding = z.object({
  ...record, decisionId: id, claim: text(500), outcome: z.enum(['supported', 'contradicted', 'inconclusive']),
  context: applicability, observedAt: timestamp, synthetic: z.boolean(),
});

export const TASK_STATES = ['context-requested', 'awaiting-objective', 'evaluating', 'awaiting-approval',
  'running', 'updating', 'completed', 'cancelled'] as const;
export const agentTask = z.object({ ...record, decisionId: id, state: z.enum(TASK_STATES), updatedAt: timestamp });

/** One per accepted request. Its key makes retries harmless: the same request cannot be applied twice. */
export const audit = z.object({
  ...record, decisionId: id, requestId: id, actor: id, action: text(60), at: timestamp,
});
/** Per-installation metadata. Forge already separates installations; this records the data format. */
export const installation = z.object({ ...record, createdAt: timestamp });

export type Hypothesis = z.infer<typeof hypothesis>;
export type Action = z.infer<typeof action>;
export type Objective = z.infer<typeof objective>;
export type Decision = z.infer<typeof decision>;
export type Experiment = z.infer<typeof experiment>;
export type Applicability = z.infer<typeof applicability>;
export type Finding = z.infer<typeof finding>;
export type AgentTask = z.infer<typeof agentTask>;
export type Audit = z.infer<typeof audit>;
