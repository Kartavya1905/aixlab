// Forge entry point: thin handlers only. Issue ids come from Forge context, never from the browser payload.
import Resolver from '@forge/resolver';
import { AccessError, jiraSource, readIssue } from './context/jira';
import { loadPanel, startDecision, type Deps } from './service';
import { kvsStore } from './store/kvs';

const resolver = new Resolver();

function register<T>(name: string, run: (deps: Deps, issueId: string) => Promise<T>) {
  resolver.define(name, async ({ context }) => {
    const issueId = context.extension?.issue?.id;
    if (!issueId) return { ok: false, error: 'Open AIxLab from a Jira work item.' };
    const deps: Deps = {
      store: kvsStore, sources: [jiraSource], now: () => new Date(),
      readIssue: (id) => readIssue(id, context.siteUrl ?? ''),
    };
    try {
      return { ok: true, data: await run(deps, String(issueId)) };
    } catch (error) {
      if (error instanceof AccessError) return { ok: false, error: error.message };
      console.error(`${name} failed`, error instanceof Error ? error.message : 'unknown');
      return { ok: false, error: 'AIxLab could not finish that. Please try again.' };
    }
  });
}

register('loadPanel', loadPanel);
register('startDecision', startDecision);

export const handler = resolver.getDefinitions();
