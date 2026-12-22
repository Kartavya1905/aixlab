// Application service: use cases with injected adapters, so they are testable without Forge.
import type { Decision } from './domain/types';
import { gather, type ContextSource, type IssueContext } from './context/types';
import type { DecisionStore } from './store/types';

export interface Deps {
  store: DecisionStore;
  readIssue(issueId: string): Promise<IssueContext>; // throws when the user has no access
  sources: ContextSource[];
  now(): Date;
}

export async function loadPanel(deps: Deps, issueId: string) {
  const issue = await deps.readIssue(issueId);
  return { issue: { key: issue.key, summary: issue.summary }, decision: await deps.store.getByIssue(issueId) };
}

/** Creates the draft once; asking again returns the same decision. */
export async function startDecision(deps: Deps, issueId: string) {
  const issue = await deps.readIssue(issueId);
  const { evidence, unavailable } = await gather(issue, deps.sources);
  const existing = await deps.store.getByIssue(issueId);
  if (existing) return { decision: existing, unavailable };
  const at = deps.now().toISOString();
  const decision: Decision = {
    id: `issue-${issue.id}`, issueId: issue.id, issueKey: issue.key, question: issue.summary,
    objective: null, confirmed: false, actions: [], hypotheses: [], evidence, createdAt: at, updatedAt: at,
  };
  await deps.store.save(decision);
  return { decision, unavailable };
}
