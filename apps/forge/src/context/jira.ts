// Jira adapter. Always calls as the current user, so Jira enforces their permissions.
import api, { route } from '@forge/api';
import { AccessError } from '../service';
import type { ContextSource, IssueContext } from './types';

interface LinkedIssue { id: string; key: string; fields: { summary: string } }

export async function readIssue(issueId: string, siteUrl: string): Promise<IssueContext> {
  const response = await api.asUser().requestJira(route`/rest/api/3/issue/${issueId}?fields=summary,issuelinks,parent,subtasks`);
  if (response.status === 401 || response.status === 403 || response.status === 404) {
    throw new AccessError('You do not have access to this work item');
  }
  if (!response.ok) throw new Error(`Jira returned ${response.status}`);
  const { id, key, fields } = await response.json();
  const linked: LinkedIssue[] = [
    ...(fields.parent ? [fields.parent] : []),
    ...(fields.subtasks ?? []),
    ...(fields.issuelinks ?? []).map((l: { inwardIssue?: LinkedIssue; outwardIssue?: LinkedIssue }) => l.outwardIssue ?? l.inwardIssue),
  ].filter(Boolean);
  return {
    id, key, summary: fields.summary,
    evidence: linked.map((i) => ({
      id: `jira:${i.id}`, source: 'jira', title: `${i.key}: ${i.fields.summary}`, url: `${siteUrl}/browse/${i.key}`,
    })),
  };
}

export const jiraSource: ContextSource = {
  name: 'jira',
  related: async (issue) => ({ available: true, evidence: issue.evidence }),
};

export async function canEditIssue(issueId: string): Promise<boolean> {
  const response = await api.asUser().requestJira(route`/rest/api/3/mypermissions?issueId=${issueId}&permissions=EDIT_ISSUES`);
  if (!response.ok) return false;
  return (await response.json()).permissions?.EDIT_ISSUES?.havePermission === true;
}
