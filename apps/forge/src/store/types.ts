// Storage boundary. Milestone 2 replaces the implementation behind it, not its callers.
import type { Decision } from '../domain/types';

export interface DecisionStore {
  getByIssue(issueId: string): Promise<Decision | null>;
  save(decision: Decision): Promise<void>;
}
