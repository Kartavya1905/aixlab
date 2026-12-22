// Context engine: gathers evidence live, as the person looking, from independent sources.
// Titles are never stored: a colleague who cannot open a linked item must not learn its name from AIxLab.
export type SourceName = 'jira' | 'confluence' | 'graph';

export interface Evidence {
  /** Canonical id such as jira:10001, so the same item found twice merges into one. */
  id: string;
  title: string;
  url: string;
  /** Why it is here, and which system said so. */
  provenance: { source: SourceName; label: string }[];
}

export interface IssueContext { id: string; key: string; summary: string; evidence: Evidence[] }
export interface ContextSource { name: SourceName; related(issue: IssueContext): Promise<Evidence[]> }
export interface SourceStatus { source: SourceName; count: number; problem?: string }

/** Thrown by a source to explain, in words a user understands, why it could not be read. */
export class SourceUnavailable extends Error {}

const MAX_EVIDENCE = 25;

function withTimeout<T>(work: Promise<T>, ms: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout>;
  const limit = new Promise<never>((_, reject) => { timer = setTimeout(() => reject(new SourceUnavailable('Took too long to answer')), ms); });
  return Promise.race([work, limit]).finally(() => clearTimeout(timer));
}

/** Asks every source at once. One failing source never hides the others, and is always reported. */
export async function gather(issue: IssueContext, sources: ContextSource[], timeoutMs = 8000) {
  const results = await Promise.all(sources.map(async ({ name, related }) => {
    try {
      return { name, items: await withTimeout(related(issue), timeoutMs), problem: undefined };
    } catch (error) {
      if (!(error instanceof SourceUnavailable)) console.error(`${name} context failed`, error instanceof Error ? error.message : 'unknown');
      return { name, items: [] as Evidence[], problem: error instanceof SourceUnavailable ? error.message : 'Could not be read right now' };
    }
  }));
  const merged = new Map<string, Evidence>();
  for (const item of results.flatMap((r) => r.items)) {
    if (item.id === `jira:${issue.id}` || !item.url.startsWith('https://')) continue;
    const seen = merged.get(item.id);
    if (!seen) merged.set(item.id, { ...item, provenance: [...item.provenance] });
    else for (const p of item.provenance) {
      if (!seen.provenance.some((q) => q.source === p.source && q.label === p.label)) seen.provenance.push(p);
    }
  }
  const status: SourceStatus[] = results.map((r) => ({ source: r.name, count: r.items.length, ...(r.problem && { problem: r.problem }) }));
  return { evidence: [...merged.values()].slice(0, MAX_EVIDENCE), status };
}

/** The only evidence that may leave Forge: anything known solely through the Teamwork Graph is removed. */
export function shareable(evidence: Evidence[]): Evidence[] {
  return evidence
    .map((e) => ({ ...e, provenance: e.provenance.filter((p) => p.source !== 'graph') }))
    .filter((e) => e.provenance.length > 0);
}
