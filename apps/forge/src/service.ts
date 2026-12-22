// Application service: use cases with injected adapters, so they are testable without Forge.
import { randomUUID } from 'node:crypto';
import { analyse } from './engine/analysis';
import { proposal as proposalSchema, SCHEMA, type Decision, type Proposal } from './domain/types';
import { gather, type ContextSource, type Evidence, type IssueContext } from './context/types';
import { ValidationError, type Repository } from './store/repository';

export class AccessError extends Error {}

export interface Deps {
  repo: Repository;
  /** Runs as the current user and throws AccessError when they cannot see the work item. */
  readIssue(issueId: string): Promise<IssueContext>;
  /** Text of the work item and its evidence, keyed by evidence id, for the language model to read. */
  readDetails(ids: string[]): Promise<Record<string, string>>;
  canEdit(issueId: string): Promise<boolean>;
  sources: ContextSource[];
  actor: string;
  now(): Date;
}

async function requireEdit(deps: Deps, issueId: string) {
  if (!(await deps.canEdit(issueId))) throw new AccessError('You need permission to edit this work item');
}

export async function loadPanel(deps: Deps, issueId: string) {
  const issue = await deps.readIssue(issueId);
  const decision = await deps.repo.decisionForIssue(issueId, deps.now());
  const history = decision ? await deps.repo.list('audit', decision.id, 10) : [];
  return {
    issue: { key: issue.key, summary: issue.summary }, decision, analysis: decision && analyse(decision),
    history: history.map(({ id, action, at }) => ({ id, action, at })), // no account ids sent to the browser
  };
}

/** Evidence is gathered fresh for each viewer, so everyone sees only what they are allowed to see. */
export async function loadContext(deps: Deps, issueId: string) {
  return gather(await deps.readIssue(issueId), deps.sources);
}

/** Creates the draft once; asking again returns the same decision. */
export async function startDecision(deps: Deps, issueId: string): Promise<Decision> {
  const issue = await deps.readIssue(issueId);
  await requireEdit(deps, issueId);
  const existing = await deps.repo.decisionForIssue(issueId, deps.now());
  if (existing) return existing;
  const at = deps.now().toISOString();
  const id = `issue-${issue.id}`;
  await deps.repo.apply({ id: 'start', actor: deps.actor, action: 'started', at, decisionId: id }, [{
    entity: 'decision',
    record: {
      schema: SCHEMA, id, version: 0, issueId: issue.id, issueKey: issue.key, question: issue.summary, objective: null,
      confirmed: false, actions: [], hypotheses: [], unknowns: [], proposal: null, evidence: [], createdAt: at, updatedAt: at,
    },
  }]);
  return (await deps.repo.decisionForIssue(issueId, deps.now()))!;
}

const cited = (hypotheses: Proposal['hypotheses']) => new Set(hypotheses.flatMap((h) => [...h.supporting, ...h.conflicting]));

/** Everything the language model may reason from, with ids it must cite. */
export async function describeForModel(deps: Deps, issueRef: string) {
  const issue = await deps.readIssue(issueRef);
  const { evidence, status } = await gather(issue, deps.sources);
  const self = `jira:${issue.id}`;
  const details = await deps.readDetails([self, ...evidence.map((e) => e.id)]);
  const decision = await deps.repo.decisionForIssue(issue.id, deps.now());
  return {
    workItem: { key: issue.key, summary: issue.summary, description: details[self] ?? '' },
    currentObjective: decision?.objective?.statement ?? null,
    evidence: evidence.map((e: Evidence) => ({ id: e.id, title: e.title, why: e.provenance.map((p) => p.label).join(', '), text: details[e.id] ?? '' })),
    sourcesNotRead: status.filter((s) => s.problem).map((s) => `${s.source}: ${s.problem}`),
  };
}

export type SaveResult = { saved: true; workItem: string } | { saved: false; problems: string[] };

/** Accepts a model's suggestion only if it fits the schema and every citation is evidence this user can really open. */
export async function saveProposal(deps: Deps, issueRef: string, raw: string): Promise<SaveResult> {
  let json: unknown;
  try {
    json = JSON.parse(raw.trim().replace(/^```(?:json)?\s*|\s*```$/g, ''));
  } catch {
    return { saved: false, problems: ['proposal is not valid JSON'] };
  }
  const parsed = proposalSchema.safeParse(json);
  if (!parsed.success) return { saved: false, problems: parsed.error.issues.slice(0, 10).map((i) => `${i.path.join('.') || 'proposal'}: ${i.message}`) };

  const issue = await deps.readIssue(issueRef);
  const real = new Set((await gather(issue, deps.sources)).evidence.map((e) => e.id));
  const invented = [...cited(parsed.data.hypotheses)].filter((id) => !real.has(id));
  if (invented.length) return { saved: false, problems: invented.slice(0, 10).map((id) => `"${id.slice(0, 80)}" is not an evidence id for this work item`) };

  const current = await startDecision(deps, issue.id);
  const at = deps.now().toISOString();
  await deps.repo.apply({ id: randomUUID(), actor: deps.actor, action: 'suggested', at, decisionId: current.id },
    [{ entity: 'decision', record: { ...current, proposal: parsed.data, updatedAt: at } }]);
  return { saved: true, workItem: issue.key };
}

/** `version` is the one the user was looking at, so nobody silently overwrites a colleague. */
export interface ConfirmInput {
  requestId: string; version: number; objective: string; actions: string[];
  hypotheses: { statement: string; prediction: string; observable: string; assumptions: string[]; supporting: string[]; conflicting: string[] }[];
}

/** The person, not the model, decides what the calculation will use. */
export async function confirmDecision(deps: Deps, issueId: string, input: ConfirmInput): Promise<Decision> {
  const issue = await deps.readIssue(issueId);
  await requireEdit(deps, issueId);
  const current = await deps.repo.decisionForIssue(issueId, deps.now());
  if (!current) throw new Error('Start a decision first');
  const evidence = [...cited(input.hypotheses)];
  const known = new Set([...current.evidence.map((e) => e.id), ...(current.proposal ? cited(current.proposal.hypotheses) : [])]);
  if (evidence.some((id) => !known.has(id))) throw new ValidationError(`Unknown evidence on ${issue.key}`);
  // Numbers the team already gave survive an edit as long as the wording they were given for is unchanged.
  const same = (a: string, b: string) => a.trim() === b.trim();
  const before = input.hypotheses.map((h) => current.hypotheses.find((old) => same(old.statement, h.statement)));
  const keepPriors = before.every(Boolean) && before.length === current.hypotheses.length;
  const keptUtility = (name: string) => {
    const old = current.actions.find((a) => same(a.name, name));
    return Object.fromEntries(before.flatMap((h, i) => (old && h && old.utility[h.id] !== undefined ? [[`h${i + 1}`, old.utility[h.id]!]] : [])));
  };
  const at = deps.now().toISOString();
  await deps.repo.apply({ id: input.requestId, actor: deps.actor, action: 'confirmed', at, decisionId: current.id }, [{
    entity: 'decision',
    record: {
      ...current, version: input.version, updatedAt: at, confirmed: true, proposal: null, unknowns: [],
      objective: { statement: input.objective, utilityUnit: 'points' },
      actions: input.actions.map((name, i) => ({ id: `a${i + 1}`, name, utility: keptUtility(name) })),
      // No information yet about which explanation is right, so all start equal and are labelled as assumed.
      hypotheses: input.hypotheses.map((h, i) => ({ ...h, id: `h${i + 1}`, ...(keepPriors
        ? { prior: before[i]!.prior, priorSource: before[i]!.priorSource }
        : { prior: 1 / input.hypotheses.length, priorSource: 'assumed' as const }) })),
      evidence: evidence.map((id) => ({ id })),
    },
  }]);
  return (await deps.repo.decisionForIssue(issueId, deps.now()))!;
}

/** Percentages for each explanation and 0-100 scores for each option under each explanation, all given by the team. */
export interface EstimateInput { requestId: string; version: number; priors: Record<string, number>; utilities: Record<string, Record<string, number>> }

export async function setEstimates(deps: Deps, issueId: string, input: EstimateInput): Promise<Decision> {
  await deps.readIssue(issueId);
  await requireEdit(deps, issueId);
  const current = await deps.repo.decisionForIssue(issueId, deps.now());
  if (!current?.confirmed) throw new ValidationError('Confirm the options first');
  const total = current.hypotheses.reduce((sum, h) => sum + (input.priors[h.id] ?? NaN), 0);
  if (!(Math.abs(total - 100) < 0.5)) throw new ValidationError('The percentages must add up to 100');
  const record = {
    ...current, version: input.version, updatedAt: deps.now().toISOString(),
    hypotheses: current.hypotheses.map((h) => ({ ...h, prior: input.priors[h.id]! / total, priorSource: 'elicited' as const })),
    actions: current.actions.map((a) => ({ ...a, utility: Object.fromEntries(current.hypotheses.map((h) => [h.id, input.utilities[a.id]?.[h.id] ?? NaN])) })),
  };
  await deps.repo.apply({ id: input.requestId, actor: deps.actor, action: 'estimated', at: record.updatedAt, decisionId: current.id }, [{ entity: 'decision', record }]);
  return (await deps.repo.decisionForIssue(issueId, deps.now()))!;
}
