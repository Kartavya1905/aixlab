// MCP boundary: plain functions over the same repository and engines. Exposed through rovo:mcp in Milestone 11.
import type { Repository } from '../store/repository';

export async function getDecision(repo: Repository, canView: (issueId: string) => Promise<boolean>, issueId: string, now: Date) {
  if (!(await canView(issueId))) return { found: false as const };
  const decision = await repo.decisionForIssue(issueId, now);
  return decision ? { found: true as const, decision } : { found: false as const };
}
