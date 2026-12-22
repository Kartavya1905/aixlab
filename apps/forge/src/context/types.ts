// Context engine boundary. Every source reports availability honestly instead of returning silent empties.
import type { Evidence } from '../domain/types';

export interface IssueContext {
  id: string;
  key: string;
  summary: string;
  evidence: Evidence[];
}

export type SourceResult = { available: true; evidence: Evidence[] } | { available: false; reason: string };

/** Implemented by Jira now; Confluence and Teamwork Graph join in Milestone 3. */
export interface ContextSource {
  name: Evidence['source'];
  related(issue: IssueContext): Promise<SourceResult>;
}

export async function gather(issue: IssueContext, sources: ContextSource[]) {
  const results = await Promise.all(sources.map(async (s) => {
    try {
      return { name: s.name, result: await s.related(issue) };
    } catch {
      return { name: s.name, result: { available: false, reason: 'Request failed' } as SourceResult };
    }
  }));
  const seen = new Set<string>();
  const evidence = results.flatMap((r) => (r.result.available ? r.result.evidence : []))
    .filter((e) => !seen.has(e.url) && !!seen.add(e.url));
  const unavailable = results.flatMap((r) => (r.result.available ? [] : [{ source: r.name, reason: r.result.reason }]));
  return { evidence, unavailable };
}
