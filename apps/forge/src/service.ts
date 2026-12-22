// Application service: use cases with injected adapters, so they are testable without Forge.
import type { Decision } from './domain/types';
import { gather, type ContextSource, type IssueContext } from './context/types';
import type { Repository } from './store/repository';

export class AccessError extends Error {}

export interface Deps {
  repo: Repository;
  /** Runs as the current user and throws AccessError when they cannot see the work item. */
  readIssue(issueId: string): Promise<IssueContext>;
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
    issue: { key: issue.key, summary: issue.summary }, decision,
    history: history.map(({ id, action, at }) => ({ id, action, at })), // no account ids sent to the browser
  };
}

/** Creates the draft once; asking again returns the same decision. */
export async function startDecision(deps: Deps, issueId: string) {
  const issue = await deps.readIssue(issueId);
  await requireEdit(deps, issueId);
  const { evidence, unavailable } = await gather(issue, deps.sources);
  const existing = await deps.repo.decisionForIssue(issueId, deps.now());
  if (existing) return { decision: existing, unavailable };
  const at = deps.now().toISOString();
  const id = `issue-${issue.id}`;
  await deps.repo.apply({ id: 'start', actor: deps.actor, action: 'started', at, decisionId: id }, [{
    entity: 'decision',
    record: {
      schema: 1, id, version: 0, issueId: issue.id, issueKey: issue.key, question: issue.summary, objective: null,
      confirmed: false, actions: [], hypotheses: [], unknowns: [], evidence, createdAt: at, updatedAt: at,
    },
  }]);
  return { decision: (await deps.repo.decisionForIssue(issueId, deps.now()))!, unavailable };
}

/** `version` is the one the user was looking at, so nobody silently overwrites a colleague. */
export interface ObjectiveInput { requestId: string; version: number; statement: string; utilityUnit: string }

export async function setObjective(deps: Deps, issueId: string, input: ObjectiveInput): Promise<Decision> {
  await deps.readIssue(issueId);
  await requireEdit(deps, issueId);
  const current = await deps.repo.decisionForIssue(issueId, deps.now());
  if (!current) throw new Error('Start a decision first');
  const at = deps.now().toISOString();
  await deps.repo.apply({ id: input.requestId, actor: deps.actor, action: 'objective-set', at, decisionId: current.id }, [{
    entity: 'decision',
    // Changing the objective withdraws any earlier confirmation.
    record: { ...current, version: input.version, confirmed: false, updatedAt: at, objective: { statement: input.statement, utilityUnit: input.utilityUnit } },
  }]);
  return (await deps.repo.decisionForIssue(issueId, deps.now()))!;
}
