// MCP boundary: plain functions over the same store and engines. Exposed through rovo:mcp in Milestone 11.
import type { DecisionStore } from '../store/types';

export async function getDecision(store: DecisionStore, canView: (issueId: string) => Promise<boolean>, issueId: string) {
  if (!(await canView(issueId))) return { found: false as const };
  const decision = await store.getByIssue(issueId);
  return decision ? { found: true as const, decision } : { found: false as const };
}
