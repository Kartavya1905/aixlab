// Forge entry point: thin handlers only. User ids come from Forge context, never from a payload.
import api, { assumeTrustedRoute } from '@forge/api';
import Resolver from '@forge/resolver';
import { confluenceSource } from './context/confluence';
import { readDetails } from './context/details';
import { graphSource } from './context/graph';
import type { JiraFetch } from './context/http';
import { canEditIssue, jiraSource, readIssue } from './context/jira';
import { jiraWork } from './context/jira-work';
import { compareExperiments, findConsequentialUnknown, getDecision, getReusableFinding } from './mcp/tools';
import { explain, handlers } from './handlers';
import { describeForModel, saveDesigns, saveProposal, type Deps } from './service';
import { forgeBackend } from './store/forge';
import { Repository } from './store/repository';

const repo = new Repository(forgeBackend);
// Every path is built by context/http's `path`, which encodes the values put into it.
const jira: JiraFetch = (url, init) => api.asUser().requestJira(assumeTrustedRoute(url), { ...init, headers: { Accept: 'application/json', ...(init ? { 'Content-Type': 'application/json' } : {}) } });

function dependencies(actor: string, cloudId: string, siteUrl: string): Deps {
  return {
    repo, actor, now: () => new Date(), readDetails, work: jiraWork(jira),
    canEdit: (id) => canEditIssue(jira, id),
    sources: [jiraSource(jira, siteUrl), confluenceSource(siteUrl), graphSource(cloudId)],
    readIssue: (id) => readIssue(jira, id, siteUrl),
  };
}

// ---- Jira panel ----
const resolver = new Resolver();

for (const [name, handle] of Object.entries(handlers)) {
  resolver.define(name, async ({ context, payload }) => {
    const issueId = context.extension?.issue?.id;
    if (!issueId || !context.accountId) return { ok: false, error: 'Open AIxLab from a Jira work item while signed in.' };
    return handle(dependencies(context.accountId, context.cloudId ?? '', context.siteUrl ?? ''), String(issueId), payload);
  });
}
export const handler = resolver.getDefinitions();

// ---- Rovo agent actions ----
interface ActionPayload { issueKey?: unknown; explanation?: unknown; population?: unknown; measure?: unknown; proposal?: unknown; tests?: unknown; context?: { cloudId?: string; jira?: { url?: string; issueKey?: unknown } } }
interface ActionContext { principal?: { accountId?: string }; accountId?: string; cloudId?: string; siteUrl?: string }

/** The key comes from a language model, so it only selects an item; Jira still decides what this user may see. */
async function action<T>(name: string, payload: ActionPayload, context: ActionContext, run: (deps: Deps, issueKey: string) => Promise<T>) {
  const issueKey = issueKeyOf(payload);
  if (!issueKey) return { error: 'Provide a Jira work item key such as ABC-12.' };
  return signedIn(name, payload, context, (deps) => run(deps, issueKey));
}
const issueKeyOf = (payload: ActionPayload) => [payload.issueKey, payload.context?.jira?.issueKey].map(String).find((k) => /^[A-Z][A-Z0-9_]+-\d+$/.test(k));

async function signedIn<T>(name: string, payload: ActionPayload, context: ActionContext, run: (deps: Deps) => Promise<T>) {
  const actor = context.principal?.accountId ?? context.accountId;
  if (!actor) return { error: 'AIxLab needs a signed-in user.' };
  const url = payload.context?.jira?.url;
  const siteUrl = context.siteUrl ?? (url ? new URL(url).origin : '');
  try {
    return await run(dependencies(actor, context.cloudId ?? payload.context?.cloudId ?? '', siteUrl));
  } catch (error) {
    return { error: explain(name, error).error };
  }
}

export const readDecision = (payload: ActionPayload, context: ActionContext) => action('readDecision', payload, context, describeForModel);
export const suggestDecision = (payload: ActionPayload, context: ActionContext) =>
  action('suggestDecision', payload, context, (deps, key) => saveProposal(deps, key, String(payload.proposal ?? '')));
export const suggestTests = (payload: ActionPayload, context: ActionContext) =>
  action('suggestTests', payload, context, (deps, key) => saveDesigns(deps, key, String(payload.tests ?? '')));

// ---- MCP tools ----
export const mcpDecision = (payload: ActionPayload, context: ActionContext) => action('mcpDecision', payload, context, getDecision);
export const mcpUnknown = (payload: ActionPayload, context: ActionContext) => action('mcpUnknown', payload, context, findConsequentialUnknown);
export const mcpExperiments = (payload: ActionPayload, context: ActionContext) => action('mcpExperiments', payload, context, compareExperiments);
export const mcpFinding = (payload: ActionPayload, context: ActionContext) => {
  const text = (value: unknown) => (typeof value === 'string' ? value : '');
  return signedIn('mcpFinding', payload, context, (deps) => getReusableFinding(deps, { explanation: text(payload.explanation), population: text(payload.population), measure: text(payload.measure) }));
};
