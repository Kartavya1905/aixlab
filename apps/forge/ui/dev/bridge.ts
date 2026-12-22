// Local preview only: stands in for @forge/bridge and runs the real handlers over in-memory storage.
// Nothing here ships. "Rovo" replies are fixed samples, sent through the same validation as real ones.
import { setGlobalTheme } from '@atlaskit/tokens/set-global-theme';
import { handlers } from '../../src/handlers';
import { saveDesigns, saveProposal, type Deps } from '../../src/service';
import { memoryBackend } from '../../src/store/memory';
import { Repository } from '../../src/store/repository';
import sample from './sample.json';

const options = new URLSearchParams(location.search); // ?theme=dark &fail=1 &slow=1500 (ms) &readonly=1
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
/** For trying out recovery: which create call fails (2 = the second), and how many evidence lookups fail. */
export const faults = { create: 0, loadContext: 0 };
const created: { key: string; summary: string; label: string }[] = [];
const deps: Deps = {
  work: {
    find: async (label) => created.filter((c) => c.label === label),
    create: async ({ summary, label }) => { if (--faults.create === 0) throw new Error('Jira said no'); created.push({ key: `DEMO-${created.length + 10}`, summary, label }); return created.at(-1)!.key; },
    link: async () => {}, comment: async () => {},
  },
  repo: new Repository(memoryBackend()), actor: 'local-user', now: () => new Date(), canEdit: async () => !options.has('readonly'),
  readDetails: async () => ({}), sources: [{ name: 'jira', related: async (i) => i.evidence }],
  readIssue: async (id) => ({ id, key: 'DEMO-1', summary: sample.summary, evidence: sample.evidence.map((e) => ({ ...e, provenance: [{ source: 'jira' as const, label: 'Linked' }] })) }),
};

export async function invoke(name: string, payload: unknown) {
  await wait(options.has('slow') ? Number(options.get('slow')) || 60_000 : 150);
  if (options.has('fail') || (name === 'loadContext' && faults.loadContext-- > 0)) return { ok: false, error: 'AIxLab could not finish that. Please try again.' };
  return handlers[name]!(deps, '1', JSON.parse(JSON.stringify(payload ?? null)));
}
export const rovo = {
  open: async ({ prompt }: { prompt: string }) => {
    setTimeout(() => void (/find out/.test(prompt) ? saveDesigns(deps, '1', JSON.stringify(sample.tests)) : saveProposal(deps, '1', JSON.stringify(sample.proposal))), 500);
  },
};
export const router = { open: async (url: string) => console.log('open', url) };
export const view = { theme: { enable: () => setGlobalTheme({ colorMode: options.get('theme') === 'dark' ? 'dark' : 'light' }) } };
