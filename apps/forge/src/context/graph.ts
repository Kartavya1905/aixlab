// Teamwork Graph adapter: Atlassian-maintained curated queries, run as the current user so results are permission-filtered.
// Note: when an admin withholds a graph scope the API returns fewer rows, not an error, so an empty answer is reported as empty.
import api from '@forge/api';
import { SourceUnavailable, type ContextSource, type Evidence } from './types';

const QUERY = `query aixlab_workItemContext($id: ID!) {
  jiraWorkItemGoals(id: $id, first: 25) { edges { node { __typename ... on AtlassianGoal { id name url archived } } } }
  jiraWorkItemHierarchy(id: $id, first: 25) { edges { node { __typename ... on JiraWorkItem { issueId key summary webUrl } } } }
}`;

interface Goal { __typename: 'AtlassianGoal'; id: string; name?: string; url?: string; archived?: boolean }
interface WorkItem { __typename: 'JiraWorkItem'; issueId?: string; key?: string; summary?: string; webUrl?: string }
interface Edges<T> { edges?: ({ node?: T | null } | null)[] | null }
const nodes = <T>(c?: Edges<T> | null) => (c?.edges ?? []).flatMap((e) => (e?.node ? [e.node] : []));

export const graphSource = (cloudId: string): ContextSource => ({
  name: 'graph',
  related: async (issue) => {
    const response = await api.asUser().requestTeamworkGraph(
      QUERY, { id: `ari:cloud:jira:${cloudId}:issue/${issue.id}` }, 'aixlab_workItemContext',
      undefined, { 'X-Query-Context': `ari:cloud:platform::site/${cloudId}` },
    );
    if (response.status === 401 || response.status === 403) throw new SourceUnavailable('An administrator has not granted access');
    if (!response.ok) throw new Error(`Teamwork Graph returned ${response.status}`);
    const { data, errors } = (await response.json()) as {
      data?: { jiraWorkItemGoals?: Edges<Goal> | null; jiraWorkItemHierarchy?: Edges<WorkItem> | null }; errors?: { message: string }[];
    };
    if (errors?.length) {
      console.warn('graph errors', errors.map((e) => e.message.slice(0, 200)).join(' | '));
      if (!data?.jiraWorkItemGoals && !data?.jiraWorkItemHierarchy) throw new SourceUnavailable('Could not answer right now');
    }
    const goals = nodes(data?.jiraWorkItemGoals).filter((g) => g.name && g.url && !g.archived).map((g): Evidence => ({
      id: `goal:${g.id}`, title: g.name!, url: g.url!, provenance: [{ source: 'graph', label: 'Goal this contributes to' }],
    }));
    const work = nodes(data?.jiraWorkItemHierarchy).filter((w) => w.issueId && w.key && w.webUrl).map((w): Evidence => ({
      id: `jira:${w.issueId}`, title: `${w.key}: ${w.summary ?? ''}`, url: w.webUrl!, provenance: [{ source: 'graph', label: 'Related work' }],
    }));
    return [...goals, ...work];
  },
});
