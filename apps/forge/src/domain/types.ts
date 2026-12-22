// AIxLab domain model: Decision -> Unknown -> Experiment -> Learning.
// Schemas validate every write and every read; the TypeScript types are derived from them.
import { z } from 'zod';

/** Current stored data format. Raise it together with a step in store/migrations.ts. */
export const SCHEMA = 5;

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
const evidenceIds = z.array(z.string().min(1).max(300)).max(10);
/** A competing explanation, stated so that something observable could contradict it. */
export const hypothesis = z.object({
  id, statement: text(500), prediction: text(500), observable: z.string().trim().max(500),
  assumptions: z.array(text(300)).max(5), supporting: evidenceIds, conflicting: evidenceIds,
  prior: probability, priorSource: inputSource,
});
export const distinct = (values: string[]) => new Set(values.map((v) => v.trim().toLowerCase())).size === values.length;
/** What the language model may suggest. It has no numbers: model-made probabilities are not calibrated. */
export const proposal = z.strictObject({
  objective: text(500),
  actions: z.array(text(200)).min(2).max(5).refine(distinct, 'Actions must differ from each other'),
  hypotheses: z.array(z.strictObject({
    statement: text(500), prediction: text(500), observable: text(500),
    assumptions: z.array(text(300)).max(5), supporting: evidenceIds, conflicting: evidenceIds,
  })).min(2).max(5).refine((h) => distinct(h.map((x) => x.statement)), 'Hypotheses must differ from each other'),
});
/** Something the team could do, with its utility if each hypothesis is true. */
export const action = z.object({ id, name: text(200), utility: z.record(id, z.number().min(0).max(100)) });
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
  /** An unreviewed suggestion. Never used in any calculation. */
  proposal: proposal.nullable(),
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
  if (d.confirmed && d.hypotheses.length < 2) fail('A confirmed decision needs two hypotheses');
});

export const experimentResult = z.object({
  outcomeId: id.nullable(), // null = inconclusive
  synthetic: z.boolean(), note: z.string().max(2000), recordedAt: timestamp,
  /** What the result changed, in words, so it stays readable after the options are edited. */
  beliefs: z.array(z.object({ statement: text(500), before: probability, after: probability })).max(5),
  choiceBefore: text(200), choiceAfter: text(200),
});
export const EXPERIMENT_KINDS = ['controlled', 'interview', 'messaging', 'operational', 'observational'] as const;
/** The design of a test. It has no numbers, so a language model may suggest one. */
export const experimentDesign = z.strictObject({
  kind: z.enum(EXPERIMENT_KINDS), name: text(200), method: text(1000), audience: text(300), measure: text(300),
  /** The result that would count as "yes", fixed before the test starts. */
  yesResult: text(300),
});
/** The team's estimates. chanceOfYes[hypothesisId] = P(yes result | that explanation is true). Costs use the decision's points. */
export const experimentEstimate = z.object({
  chanceOfYes: z.record(id, probability),
  cost: z.number().min(0).max(100), delayCost: z.number().min(0).max(100), downside: z.number().min(0).max(100),
  /** Fingerprint of the explanations these numbers were given for. */
  basis: z.string().max(64),
});
export const experiment = z.object({
  ...record, decisionId: id, design: experimentDesign, suggestedBy: z.enum(['rovo', 'team']),
  estimate: experimentEstimate.nullable(),
  status: z.enum(['proposed', 'approved', 'rejected', 'running', 'finished']),
  /** Jira work items created when the team approved the test. */
  work: z.array(z.object({ role: text(60), key: text(50) })).max(10),
  result: experimentResult.nullable(), updatedAt: timestamp,
});

/** Where a finding was observed; decides whether it may be reused elsewhere. */
export const applicability = z.object({ population: text(300), mechanism: text(500), metric: text(300) });
export const finding = z.object({
  ...record, decisionId: id, issueId: id, issueKey: text(50), testName: text(200), kind: z.enum(EXPERIMENT_KINDS),
  /** Whether the test gave evidence for or against the explanation in `context.mechanism`. */
  outcome: z.enum(['supported', 'contradicted', 'inconclusive']),
  context: applicability, observedAt: timestamp, synthetic: z.boolean(),
});

/** One conversation with the assigned agent. Its state is worked out from the decision, never stored, so it cannot go stale. */
export const agentTask = z.object({
  ...record, decisionId: id, issueId: id, contextId: id, updatedAt: timestamp,
  cancelled: z.boolean(),
  /** The last user message acted on. A repeated delivery of it changes nothing. */
  lastMessageId: id.nullable(),
  /** The closing message. Once set, the task is finished for good. */
  final: z.string().max(4000).nullable(),
});

/** One per accepted request. Its key makes retries harmless: the same request cannot be applied twice. */
export const audit = z.object({
  ...record, decisionId: id, requestId: id, actor: id, action: text(60), at: timestamp,
});
/** Per-installation metadata. Forge already separates installations; this records the data format. */
export const installation = z.object({ ...record, createdAt: timestamp });

export type Proposal = z.infer<typeof proposal>;
export type Hypothesis = z.infer<typeof hypothesis>;
export type Action = z.infer<typeof action>;
export type Objective = z.infer<typeof objective>;
export type Decision = z.infer<typeof decision>;
export type Experiment = z.infer<typeof experiment>;
export type ExperimentDesign = z.infer<typeof experimentDesign>;
export type Finding = z.infer<typeof finding>;
export type AgentTask = z.infer<typeof agentTask>;
export type Audit = z.infer<typeof audit>;
