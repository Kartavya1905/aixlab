// Confluence adapter: pages linked to the work item, then pages with similar wording. Always as the current user.
import api, { route } from '@forge/api';
import { keywords, rankByOverlap } from './keywords';
import { SourceUnavailable, type ContextSource, type Evidence } from './types';

interface Hit { title: string; excerpt?: string; url?: string; content?: { id: string } }

const toEvidence = (siteUrl: string, id: string, title: string, path: string, label: string): Evidence => ({
  id: `confluence:${id}`, title, url: `${siteUrl}/wiki${path}`, provenance: [{ source: 'confluence', label }],
});

async function read(response: { ok: boolean; status: number; json(): Promise<any> }) {
  if ([401, 403, 404].includes(response.status)) throw new SourceUnavailable('Not connected, or you do not have access');
  if (!response.ok) throw new Error(`Confluence returned ${response.status}`);
  return response.json();
}

async function linkedPageIds(issueId: string): Promise<string[]> {
  const response = await api.asUser().requestJira(route`/rest/api/3/issue/${issueId}/remotelink`);
  if (!response.ok) throw new Error(`Jira links returned ${response.status}`);
  const links = (await response.json()) as { globalId?: string; object?: { url?: string } }[];
  const ids = links.map((l) => /pageId=(\d+)/.exec(l.globalId ?? '')?.[1] ?? /\/wiki\/.*?\/pages\/(\d+)/.exec(l.object?.url ?? '')?.[1]);
  return [...new Set(ids.filter((id): id is string => !!id))].slice(0, 10);
}

export const confluenceSource = (siteUrl: string): ContextSource => ({
  name: 'confluence',
  related: async (issue) => {
    const linked = (await linkedPageIds(issue.id)).map(async (id) => {
      const response = await api.asUser().requestConfluence(route`/wiki/api/v2/pages/${id}`);
      if (response.status === 404) return []; // deleted, or this person may not see it
      const page = await read(response);
      return [toEvidence(siteUrl, id, page.title, page._links?.webui ?? `/pages/viewpage.action?pageId=${id}`, 'Linked page')];
    });
    const terms = keywords(issue.summary);
    const similar = async () => {
      if (terms.length < 2) return [];
      const cql = `type = page AND (${terms.map((t) => `text ~ "${t}"`).join(' OR ')})`;
      const hits = ((await read(await api.asUser().requestConfluence(route`/wiki/rest/api/search?cql=${cql}&limit=25`))).results ?? []) as Hit[];
      const usable = hits.filter((h): h is Hit & { content: { id: string }; url: string } => !!h.content?.id && !!h.url);
      return rankByOverlap(usable, (h) => `${h.title} ${(h.excerpt ?? '').replace(/@@@(end)?hl@@@/g, ' ')}`, terms, 5)
        .map((h) => toEvidence(siteUrl, h.content.id, h.title.replace(/@@@(end)?hl@@@/g, ''), h.url, 'Similar wording'));
    };
    return (await Promise.all([...linked, similar()])).flat();
  },
});
