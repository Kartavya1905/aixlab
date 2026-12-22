// Forge entry point: thin handlers only. User ids come from Forge context, never from a payload.
import Resolver from '@forge/resolver';
import { z } from 'zod';
import { confluenceSource } from './context/confluence';
import { readDetails } from './context/details';
import { graphSource } from './context/graph';
import { canEditIssue, jiraSource, readIssue } from './context/jira';
import { experimentDesign } from './domain/types';
import { AccessError, addExperiment, confirmDecision, describeForModel, estimateExperiment, loadContext, loadPanel, removeExperiment, saveDesigns, saveProposal, setEstimates, startDecision, type Deps } from './service';
import { ConflictError } from './store/backend';
import { forgeBackend } from './store/forge';
import { Repository, ValidationError } from './store/repository';

const repo = new Repository(forgeBackend);

function dependencies(actor: string, cloudId: string, siteUrl: string): Deps {
  return {
    repo, actor, now: () => new Date(), readDetails, canEdit: canEditIssue,
    sources: [jiraSource(siteUrl), confluenceSource(siteUrl), graphSource(cloudId)],
    readIssue: (id) => readIssue(id, siteUrl),
  };
}

function explain(name: string, error: unknown): { error: string; conflict?: true } {
  if (error instanceof AccessError) return { error: error.message };
  if (error instanceof ValidationError) return { error: 'Please check what you entered: something is empty, repeated or too long.' };
  if (error instanceof ConflictError) return { conflict: true, error: 'Someone else changed this decision. The latest version is shown now; please try again.' };
  console.error(`${name} failed`, error instanceof Error ? error.message : 'unknown');
  return { error: 'AIxLab could not finish that. Please try again.' };
}

// ---- Jira panel ----
const resolver = new Resolver();

function register<P, T>(name: string, input: z.ZodType<P>, run: (deps: Deps, issueId: string, payload: P) => Promise<T>) {
  resolver.define(name, async ({ context, payload }) => {
    const issueId = context.extension?.issue?.id;
    if (!issueId || !context.accountId) return { ok: false, error: 'Open AIxLab from a Jira work item while signed in.' };
    const parsed = input.safeParse(payload);
    if (!parsed.success) return { ok: false, error: 'That request was not valid.' };
    try {
      return { ok: true, data: await run(dependencies(context.accountId, context.cloudId ?? '', context.siteUrl ?? ''), String(issueId), parsed.data) };
    } catch (error) {
      return { ok: false, ...explain(name, error) };
    }
  });
}

const strings = z.array(z.string()).max(10);
register('loadPanel', z.unknown(), loadPanel);
register('loadContext', z.unknown(), loadContext);
register('startDecision', z.unknown(), startDecision);
register('confirmDecision', z.object({
  requestId: z.uuid(), version: z.number().int().min(1), objective: z.string(), actions: strings.min(2).max(5),
  hypotheses: z.array(z.object({
    statement: z.string(), prediction: z.string(), observable: z.string(), assumptions: strings, supporting: strings, conflicting: strings,
  })).min(2).max(5),
}), confirmDecision);

const numbers = z.record(z.string().max(120), z.number());
register('setEstimates', z.object({
  requestId: z.uuid(), version: z.number().int().min(1), priors: numbers, utilities: z.record(z.string().max(120), numbers),
}), setEstimates);

const target = { requestId: z.uuid(), experimentId: z.string().max(120), version: z.number().int().min(1) };
register('addExperiment', z.object({ requestId: z.uuid(), design: experimentDesign }), addExperiment);
register('estimateExperiment', z.object({ ...target, chanceOfYes: numbers, cost: z.number(), delayCost: z.number(), downside: z.number() }), estimateExperiment);
register('removeExperiment', z.object(target), removeExperiment);

export const handler = resolver.getDefinitions();

// ---- Rovo agent actions ----
interface ActionPayload { issueKey?: unknown; proposal?: unknown; tests?: unknown; context?: { cloudId?: string; jira?: { url?: string; issueKey?: unknown } } }
interface ActionContext { principal?: { accountId?: string }; accountId?: string; cloudId?: string; siteUrl?: string }

/** The key comes from a language model, so it only selects an item; Jira still decides what this user may see. */
async function action<T>(name: string, payload: ActionPayload, context: ActionContext, run: (deps: Deps, issueKey: string) => Promise<T>) {
  const issueKey = [payload.issueKey, payload.context?.jira?.issueKey].map(String).find((k) => /^[A-Z][A-Z0-9_]+-\d+$/.test(k));
  const actor = context.principal?.accountId ?? context.accountId;
  if (!issueKey) return { error: 'Provide a Jira work item key such as ABC-12.' };
  if (!actor) return { error: 'AIxLab needs a signed-in user.' };
  const url = payload.context?.jira?.url;
  const siteUrl = context.siteUrl ?? (url ? new URL(url).origin : '');
  try {
    return await run(dependencies(actor, context.cloudId ?? payload.context?.cloudId ?? '', siteUrl), issueKey);
  } catch (error) {
    return { error: explain(name, error).error };
  }
}

export const readDecision = (payload: ActionPayload, context: ActionContext) => action('readDecision', payload, context, describeForModel);
export const suggestDecision = (payload: ActionPayload, context: ActionContext) =>
  action('suggestDecision', payload, context, (deps, key) => saveProposal(deps, key, String(payload.proposal ?? '')));
export const suggestTests = (payload: ActionPayload, context: ActionContext) =>
  action('suggestTests', payload, context, (deps, key) => saveDesigns(deps, key, String(payload.tests ?? '')));
