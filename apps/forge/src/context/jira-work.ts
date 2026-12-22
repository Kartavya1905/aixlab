// Creates the Jira work items for an approved test, as the current user.
import { path, post, type JiraFetch } from './http';

/** Marks every item created for a test. */
export const WORK_LABEL = 'aixlab-';

export interface NewWork { project: string; parent: string | null; summary: string; description: string[]; label: string }
export interface WorkPort {
  /** Items already created under this label. Lets a retry continue instead of creating duplicates. */
  find(label: string): Promise<{ key: string; summary: string }[]>;
  create(item: NewWork): Promise<string>;
  link(from: string, to: string): Promise<void>;
  comment(key: string, text: string): Promise<void>;
}

const document = (paragraphs: string[]) => ({
  type: 'doc', version: 1, content: paragraphs.map((text) => ({ type: 'paragraph', content: [{ type: 'text', text }] })),
});

interface IssueType { id: string; name: string; subtask: boolean; hierarchyLevel?: number }

export function jiraWork(jira: JiraFetch): WorkPort {
  const types = new Map<string, Promise<IssueType[]>>();
  const typesOf = (project: string) => {
    if (!types.has(project)) {
      types.set(project, jira(path`/rest/api/3/issue/createmeta/${project}/issuetypes?maxResults=100`).then(async (r) => {
        if (!r.ok) throw new Error(`Jira issue types returned ${r.status}`);
        return (await r.json()).issueTypes as IssueType[];
      }));
    }
    return types.get(project)!;
  };
  const send = async (url: string, body: unknown) => {
    const response = await jira(url, post(body));
    if (!response.ok) throw new Error(`Jira returned ${response.status} for ${url.split('?')[0]}`);
    return response;
  };
  return {
    find: async (label) => {
      const response = await jira(path`/rest/api/3/search/jql?jql=${`labels = "${label}"`}&maxResults=50&fields=summary`);
      if (!response.ok) throw new Error(`Jira search returned ${response.status}`);
      return ((await response.json()).issues ?? []).map((i: { key: string; fields: { summary: string } }) => ({ key: i.key, summary: i.fields.summary }));
    },
    create: async ({ project, parent, summary, description, label }) => {
      const all = await typesOf(project);
      const subtask = all.find((t) => t.subtask);
      const standard = all.find((t) => t.name === 'Task') ?? all.find((t) => !t.subtask && (t.hierarchyLevel ?? 0) === 0);
      // A project without subtasks still works: the steps become ordinary items linked to the test.
      const nested = parent && subtask;
      const type = nested ? subtask : standard;
      if (!type) throw new Error('This project has no usable work type');
      const response = await send('/rest/api/3/issue', {
        fields: { project: { key: project }, issuetype: { id: type.id }, summary: summary.slice(0, 250), description: document(description), labels: [label], ...(nested ? { parent: { key: parent } } : {}) },
      });
      const { key } = await response.json();
      if (parent && !nested) await send('/rest/api/3/issueLink', { type: { name: 'Relates' }, inwardIssue: { key: parent }, outwardIssue: { key } });
      return key;
    },
    link: async (from, to) => { await send('/rest/api/3/issueLink', { type: { name: 'Relates' }, inwardIssue: { key: from }, outwardIssue: { key: to } }); },
    comment: async (key, text) => { await send(path`/rest/api/3/issue/${key}/comment`, { body: document([text]) }); },
  };
}
