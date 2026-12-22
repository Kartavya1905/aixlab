// Forge entry point: thin handlers only. Issue and user ids come from Forge context, never from the browser payload.
import Resolver from '@forge/resolver';
import { z } from 'zod';
import { confluenceSource } from './context/confluence';
import { graphSource } from './context/graph';
import { canEditIssue, jiraSource, readIssue } from './context/jira';
import { AccessError, loadContext, loadPanel, setObjective, startDecision, type Deps } from './service';
import { ConflictError } from './store/backend';
import { forgeBackend } from './store/forge';
import { Repository, ValidationError } from './store/repository';

const resolver = new Resolver();
const repo = new Repository(forgeBackend);
const nothing = z.unknown();
const objectiveInput = z.object({
  requestId: z.uuid(), version: z.number().int().min(1), statement: z.string(), utilityUnit: z.string(),
});

function register<P, T>(name: string, input: z.ZodType<P>, run: (deps: Deps, issueId: string, payload: P) => Promise<T>) {
  resolver.define(name, async ({ context, payload }) => {
    const issueId = context.extension?.issue?.id;
    if (!issueId || !context.accountId) return { ok: false, error: 'Open AIxLab from a Jira work item while signed in.' };
    const parsed = input.safeParse(payload);
    if (!parsed.success) return { ok: false, error: 'That request was not valid.' };
    const siteUrl = context.siteUrl ?? '';
    const deps: Deps = {
      repo, sources: [jiraSource(siteUrl), confluenceSource(siteUrl), graphSource(context.cloudId ?? '')], actor: context.accountId, now: () => new Date(),
      readIssue: (id) => readIssue(id, siteUrl), canEdit: canEditIssue,
    };
    try {
      return { ok: true, data: await run(deps, String(issueId), parsed.data) };
    } catch (error) {
      if (error instanceof AccessError) return { ok: false, error: error.message };
      if (error instanceof ValidationError) return { ok: false, error: 'Please check what you entered: a field is empty or too long.' };
      if (error instanceof ConflictError) return { ok: false, conflict: true, error: 'Someone else changed this decision. The latest version is shown now; please try again.' };
      console.error(`${name} failed`, error instanceof Error ? error.message : 'unknown');
      return { ok: false, error: 'AIxLab could not finish that. Please try again.' };
    }
  });
}

register('loadPanel', nothing, loadPanel);
register('loadContext', nothing, loadContext);
register('startDecision', nothing, startDecision);
register('setObjective', objectiveInput, setObjective);

export const handler = resolver.getDefinitions();
