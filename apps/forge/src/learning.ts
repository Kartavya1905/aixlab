// Organisational learning: earlier results that may already answer this decision's open question.
import type { Finding } from './domain/types';
import { matchFindings, type Match } from './engine/finding';
import { AccessError, type Deps } from './service';

const MAX_SHOWN = 3;
const MAX_CHECKED = 8; // each check is one Jira request

/** Keeps only findings whose source work item this person can open. Hidden ones are left out without a trace. */
export async function visible<T>(deps: Pick<Deps, 'readIssue'>, items: T[], issueOf: (item: T) => string, limit: number): Promise<T[]> {
  const checked = await Promise.all(items.slice(0, MAX_CHECKED).map(async (item) => {
    try {
      await deps.readIssue(issueOf(item));
      return item;
    } catch (error) {
      if (error instanceof AccessError) return null;
      throw error;
    }
  }));
  return checked.filter((item) => item !== null).slice(0, limit) as T[];
}

export const allFindings = (deps: Deps): Promise<Finding[]> => deps.repo.list('finding', 'all', 100);

export async function loadFindings(deps: Deps, issueId: string): Promise<Match[]> {
  await deps.readIssue(issueId);
  const decision = await deps.repo.decisionForIssue(issueId, deps.now());
  if (!decision?.confirmed) return [];
  const [experiments, findings] = await Promise.all([deps.repo.list('experiment', decision.id), allFindings(deps)]);
  return visible(deps, matchFindings(decision, experiments, findings, deps.now()), (m) => m.finding.issueId, MAX_SHOWN);
}
