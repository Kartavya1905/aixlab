import { beforeEach, describe, expect, it, vi } from 'vitest';

const fake = vi.hoisted(() => ({ requestJira: vi.fn(), requestConfluence: vi.fn(), requestTeamworkGraph: vi.fn() }));
vi.mock('@forge/api', () => ({
  default: { asUser: () => fake },
  route: (parts: TemplateStringsArray, ...values: unknown[]) => parts.reduce((out, p, i) => out + p + (i < values.length ? encodeURIComponent(String(values[i])) : ''), ''),
}));
import { confluenceSource } from '../src/context/confluence';
import { readDetails } from '../src/context/details';
import { graphSource } from '../src/context/graph';
import { jiraSource, readIssue } from '../src/context/jira';
import { keywords, rankByOverlap } from '../src/context/keywords';
import { gather, shareable, type Evidence, type SourceName } from '../src/context/types';
import { AccessError } from '../src/service';

const site = 'https://s.atlassian.net';
const reply = (body: unknown, status = 200) => ({ ok: status < 400, status, json: async () => body });
const ev = (id: string, source: SourceName, label = 'Linked'): Evidence => ({ id, title: id, url: `${site}/${id}`, provenance: [{ source, label }] });
const issue = { id: '1', key: 'X-1', summary: 'Improve onboarding activation before launch', evidence: [ev('jira:2', 'jira')] };
const from = (name: SourceName, items: Evidence[]) => ({ name, related: async () => items });
beforeEach(() => { vi.resetAllMocks(); vi.spyOn(console, 'error').mockImplementation(() => {}); vi.spyOn(console, 'warn').mockImplementation(() => {}); });

describe('gather', () => {
  it('merges duplicates, keeps every reason, and drops the item itself and unsafe links', async () => {
    const { evidence } = await gather(issue, [
      from('jira', [ev('jira:2', 'jira'), ev('jira:1', 'jira'), { ...ev('jira:9', 'jira'), url: 'javascript:alert(1)' }]),
      from('graph', [ev('jira:2', 'graph', 'Related work')]),
    ]);
    expect(evidence).toHaveLength(1);
    expect(evidence[0]!.provenance.map((p) => p.source)).toEqual(['jira', 'graph']);
  });
  it('reports broken and slow sources and still returns the rest', async () => {
    const { evidence, status } = await gather(issue, [
      from('jira', [ev('jira:2', 'jira')]),
      { name: 'confluence', related: async () => { throw new Error('secret detail'); } },
      { name: 'graph', related: () => new Promise(() => {}) },
    ], 20);
    expect(evidence).toHaveLength(1);
    expect(status).toEqual([{ source: 'jira', count: 1 }, { source: 'confluence', count: 0, problem: 'Could not be read right now' },
      { source: 'graph', count: 0, problem: 'Took too long to answer' }]);
  });
  it('never lets graph-only evidence leave Forge', () => {
    const both = { ...ev('jira:2', 'jira'), provenance: [{ source: 'jira' as const, label: 'Linked' }, { source: 'graph' as const, label: 'Related work' }] };
    expect(shareable([both, ev('goal:1', 'graph')])).toEqual([ev('jira:2', 'jira')]);
  });
});

describe('search terms', () => {
  it('cannot be used to break out of a query', () => {
    expect(keywords('Launch" OR project = SECRET) -- the launch')).toEqual(['launch', 'project', 'secret']);
  });
  it('needs two shared words', () => {
    expect(rankByOverlap(['Launch party', 'Onboarding launch plan'], (s) => s, ['onboarding', 'launch'], 5)).toEqual(['Onboarding launch plan']);
  });
});

describe('adapters', () => {
  it('Jira: hidden items are an access error, similar items are ranked', async () => {
    fake.requestJira.mockResolvedValueOnce(reply({}, 404));
    await expect(readIssue(fake.requestJira, '1', site)).rejects.toThrow(AccessError);
    fake.requestJira.mockResolvedValueOnce(reply({ issues: [
      { id: '1', key: 'X-1', fields: { summary: issue.summary } }, { id: '5', key: 'X-5', fields: { summary: 'Onboarding activation survey' } },
      { id: '6', key: 'X-6', fields: { summary: 'Launch party' } }, { id: '7', key: 'X-7', fields: { summary: 'Review: onboarding activation test', labels: ['aixlab-issue-1'] } }] }));
    expect((await jiraSource(fake.requestJira, site).related(issue)).map((e) => e.id)).toEqual(['jira:2', 'jira:5']);
  });
  it('Confluence: linked pages come first and a hidden page is skipped', async () => {
    fake.requestJira.mockResolvedValueOnce(reply([{ globalId: 'appId=a&pageId=11' }, { object: { url: `${site}/wiki/spaces/A/pages/12/T` } }]));
    fake.requestConfluence.mockImplementation(async (url: string) => {
      if (url.includes('/pages/11')) return reply({ title: 'Interview notes', _links: { webui: '/spaces/A/pages/11' } });
      if (url.includes('/pages/12')) return reply({}, 404);
      return reply({ results: [{ title: '@@@hl@@@Onboarding@@@endhl@@@ guide', excerpt: 'activation', url: '/spaces/A/pages/13', content: { id: '13' } }] });
    });
    const found = await confluenceSource(site).related(issue);
    expect(found.map((e) => [e.id, e.title])).toEqual([['confluence:11', 'Interview notes'], ['confluence:13', 'Onboarding guide']]);
  });
  it('Confluence: says so when it is not connected', async () => {
    fake.requestJira.mockResolvedValueOnce(reply([]));
    fake.requestConfluence.mockResolvedValue(reply({}, 401));
    expect((await gather(issue, [confluenceSource(site)])).status[0]!.problem).toMatch(/Not connected/);
  });
  it('Graph: maps goals and work items, and tolerates partial answers', async () => {
    fake.requestTeamworkGraph.mockResolvedValueOnce(reply({ errors: [{ message: 'partial' }], data: {
      jiraWorkItemGoals: { edges: [{ node: { __typename: 'AtlassianGoal', id: 'ari:g/1', name: 'Raise activation', url: 'https://home/g1' } }, { node: null }] }, jiraWorkItemHierarchy: null } }));
    expect((await graphSource('c').related(issue)).map((e) => e.title)).toEqual(['Raise activation']);
    fake.requestTeamworkGraph.mockResolvedValueOnce(reply({}, 403));
    expect((await gather(issue, [graphSource('c')])).status[0]!.problem).toMatch(/administrator/);
  });
});

describe('details for the model', () => {
  it('reads text, and leaves out what this person cannot open', async () => {
    const doc = { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'First' }] }, { type: 'paragraph', content: [{ type: 'text', text: 'Second' }] }] };
    fake.requestJira.mockResolvedValueOnce(reply({ fields: { status: { name: 'Done' }, description: doc } })).mockResolvedValueOnce(reply({}, 404));
    fake.requestConfluence.mockResolvedValueOnce(reply({ body: { atlas_doc_format: { value: JSON.stringify(doc) } } }));
    expect(await readDetails(['jira:1', 'jira:2', 'confluence:3', 'goal:ari:x'])).toEqual({ 'jira:1': 'Status: Done. First\nSecond', 'confluence:3': 'First\nSecond' });
  });
});
