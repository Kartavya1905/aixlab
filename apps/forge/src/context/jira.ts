// Jira adapter. `jira` always calls as the current user, so Jira enforces their permissions.
import { AccessError } from '../service';
import { path, type JiraFetch } from './http';
import { WORK_LABEL } from './jira-work';
import { keywords, rankByOverlap } from './keywords';
import type { ContextSource, Evidence, IssueContext } from './types';

interface Issue { id: string; key: string; fields: { summary: string; labels?: string[] } }

/** Work items AIxLab created to run a test repeat its wording, so they would crowd out real evidence. */
const ownWork = (issue: Issue) => (issue.fields.labels ?? []).some((l) => l.startsWith(WORK_LABEL));

const toEvidence = (siteUrl: string, issue: Issue, label: string): Evidence => ({
  id: `jira:${issue.id}`, title: `${issue.key}: ${issue.fields.summary}`, url: `${siteUrl}/browse/${issue.key}`,
  provenance: [{ source: 'jira', label }],
});

export async function readIssue(jira: JiraFetch, issueId: string, siteUrl: string): Promise<IssueContext> {
  const response = await jira(path`/rest/api/3/issue/${issueId}?fields=summary,issuelinks,parent,subtasks`);
  if ([401, 403, 404].includes(response.status)) throw new AccessError('You do not have access to this work item');
  if (!response.ok) throw new Error(`Jira returned ${response.status}`);
  const { id, key, fields } = await response.json();
  const linked = (fields.issuelinks ?? []).map((l: { inwardIssue?: Issue; outwardIssue?: Issue }) => l.outwardIssue ?? l.inwardIssue).filter(Boolean) as Issue[];
  return {
    id, key, summary: fields.summary,
    evidence: [
      ...(fields.parent ? [toEvidence(siteUrl, fields.parent, 'Parent')] : []),
      ...linked.map((i) => toEvidence(siteUrl, i, 'Linked')),
      ...((fields.subtasks ?? []) as Issue[]).map((i) => toEvidence(siteUrl, i, 'Subtask')),
    ],
  };
}

export async function canEditIssue(jira: JiraFetch, issueId: string): Promise<boolean> {
  const response = await jira(path`/rest/api/3/mypermissions?issueId=${issueId}&permissions=EDIT_ISSUES`);
  if (!response.ok) return false;
  return (await response.json()).permissions?.EDIT_ISSUES?.havePermission === true;
}

export const jiraSource = (jira: JiraFetch, siteUrl: string): ContextSource => ({
  name: 'jira',
  related: async (issue) => {
    const terms = keywords(issue.summary);
    if (terms.length < 2) return issue.evidence;
    const jql = `(${terms.map((t) => `summary ~ "${t}"`).join(' OR ')}) ORDER BY updated DESC`;
    const response = await jira(path`/rest/api/3/search/jql?jql=${jql}&maxResults=50&fields=summary,labels`);
    if (!response.ok) throw new Error(`Jira search returned ${response.status}`);
    const found = ((await response.json()).issues ?? []) as Issue[];
    const similar = rankByOverlap(found.filter((i) => i.id !== issue.id && !ownWork(i)), (i) => i.fields.summary, terms, 5);
    return [...issue.evidence, ...similar.map((i) => toEvidence(siteUrl, i, 'Similar wording'))];
  },
});
