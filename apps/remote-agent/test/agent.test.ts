import { exportJWK, generateKeyPair, SignJWT, createLocalJWKSet } from 'jose';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { memoryBackend } from '../../forge/src/store/memory';
import type { Row } from '../../forge/src/store/backend';
import { handle } from '../src/handler';
import { APP_ID } from '../src/invocation';

vi.spyOn(console, 'log').mockImplementation(() => {});
vi.spyOn(console, 'warn').mockImplementation(() => {});

type Keys = Awaited<ReturnType<typeof generateKeyPair>>;
let real: Keys, forged: Keys, jwks: ReturnType<typeof createLocalJWKSet>;
beforeAll(async () => {
  [real, forged] = await Promise.all([generateKeyPair('RS256'), generateKeyPair('RS256')]);
  jwks = createLocalJWKSet({ keys: [{ ...(await exportJWK(real.publicKey)), alg: 'RS256', kid: 'k' }] });
});

const app = { id: APP_ID, tenantApiBaseUrl: 'https://site.atlassian.net/gateway/api/ex/jira/c1', storageApiBaseUrl: 'https://api.atlassian.com/forge/storage' };
const token = (claims: Record<string, unknown> = {}, o: { key?: Keys; aud?: string; exp?: string } = {}) =>
  new SignJWT({ app, principal: 'user-1', context: { siteUrl: 'https://site.atlassian.net' }, ...claims }).setProtectedHeader({ alg: 'RS256', kid: 'k' })
    .setIssuer('forge/invocation-token').setAudience(o.aud ?? APP_ID).setIssuedAt().setExpirationTime(o.exp ?? '1m').sign((o.key ?? real).privateKey);

/** Stand-ins for Forge storage (same conditions) and Jira (view and edit checks). */
function atlassian(allowed = true) {
  const store = memoryBackend();
  const calls: { url: string; auth: string | null }[] = [];
  const reply = (body: unknown, status = 200) => new Response(body === null ? null : JSON.stringify(body), { status });
  const outbound = (async (input: string, init: RequestInit = {}) => {
    calls.push({ url: input, auth: new Headers(init.headers).get('authorization') });
    const body = init.body ? JSON.parse(String(init.body)) : {};
    if (input.endsWith('/kvs/v1/entity/get')) {
      const value = await store.get(body.entityName, body.key);
      return value ? reply({ value }) : reply({ code: 'KEY_NOT_FOUND' }, 404);
    }
    if (input.endsWith('/kvs/v1/entity/query')) return reply({ data: (await store.list(body.entityName, body.partition[0], body.limit)).map((value) => ({ value })) });
    if (input.endsWith('/kvs/v1/transaction')) {
      try {
        await store.commit(body.set.map((s: { entityName: string; key: string; value: Row; conditions: { and: { condition: string; values: unknown[] }[] } }) =>
          ({ entity: s.entityName, key: s.key, row: s.value, expect: s.conditions.and[0]!.condition === 'NOT_EXISTS' ? null : s.conditions.and[0]!.values[0] })));
        return new Response(null, { status: 204 });
      } catch { return reply({ code: 'CONDITIONAL_CHECK_FAILED' }, 409); }
    }
    if (input.includes('/mypermissions')) return reply({ permissions: { EDIT_ISSUES: { havePermission: true } } });
    if (input.includes('/search/jql')) return reply({ issues: [] });
    if (input.includes('/rest/api/3/issue/1')) return allowed ? reply({ id: '1', key: 'X-1', fields: { summary: 'Improve activation' } }) : reply({}, 404);
    return reply({}, 500);
  }) as typeof fetch;
  return { outbound, calls };
}
async function rpc(outbound: typeof fetch, method: string, params: unknown, auth?: string, tokens = true) {
  const response = await handle(new Request('https://agent.example/a2a', {
    method: 'POST', body: JSON.stringify({ jsonrpc: '2.0', id: 'r1', method, params }),
    headers: { authorization: `Bearer ${auth ?? (await token())}`, ...(tokens ? { 'x-forge-oauth-user': 'USER', 'x-forge-oauth-system': 'SYSTEM' } : {}) },
  }), jwks, outbound);
  return { status: response.status, body: response.status === 200 ? await response.json() : null };
}
/** Same shape as the messages Jira sent in Milestone 0. */
const message = (text: string, over: Record<string, unknown> = {}) => ({ tenant: '', message: { messageId: crypto.randomUUID(), contextId: '', taskId: '', role: 'ROLE_USER', parts: [{ text, metadata: {}, filename: '', mediaType: '' }, ...(over.taskId ? [] : [{ data: { userAccountId: 'u', issue: { id: '1', fields: { key: 'X-1', summary: 's' } }, invocationType: 'ISSUE_ASSIGNMENT' }, metadata: {} }])], ...over } });

describe('only Atlassian can call the agent', () => {
  it.each([
    ['a forged signature', () => token({}, { key: forged })],
    ['another app', () => token({}, { aud: 'ari:cloud:ecosystem::app/other' })],
    ['a mismatched app id', () => token({ app: { ...app, id: 'ari:cloud:ecosystem::app/other' } })],
    ['an expired token', () => token({}, { exp: '-1m' })],
    ['no user', () => token({ principal: undefined })],
    ['a Jira address outside Atlassian', () => token({ app: { ...app, tenantApiBaseUrl: 'https://evil.example/atlassian.net' } })],
    ['a lookalike storage address', () => token({ app: { ...app, storageApiBaseUrl: 'https://api.atlassian.com.evil.example' } })],
    ['a plain http address', () => token({ app: { ...app, storageApiBaseUrl: 'http://api.atlassian.com' } })],
    ['nonsense', async () => 'abc'],
  ])('refuses %s, sending nothing out', async (_, make) => {
    const { outbound, calls } = atlassian();
    expect((await rpc(outbound, 'GetTask', { id: 't' }, await make())).status).toBe(401);
    expect(calls).toHaveLength(0);
  });
  it('refuses requests without Forge tokens, and serves nothing else', async () => {
    const { outbound } = atlassian();
    expect((await rpc(outbound, 'GetTask', { id: 't' }, undefined, false)).status).toBe(401);
    expect((await handle(new Request('https://agent.example/other', { method: 'POST' }), jwks, outbound)).status).toBe(404);
    expect((await handle(new Request('https://agent.example/healthz'), jwks, outbound)).status).toBe(204);
  });
});

describe('protocol', () => {
  it('assign, read, reply and cancel', async () => {
    const { outbound, calls } = atlassian();
    const assigned = await rpc(outbound, 'SendMessage', message('You have been assigned'));
    const task = assigned.body.result.task;
    expect(task).toMatchObject({ id: expect.stringMatching(/^task-/), contextId: expect.any(String), status: { state: 'TASK_STATE_INPUT_REQUIRED', message: { role: 'ROLE_AGENT', parts: [{ text: expect.stringContaining('I need your options first') }] } } });
    expect((await rpc(outbound, 'GetTask', { tenant: '', id: task.id })).body.result).toMatchObject({ id: task.id, status: { state: 'TASK_STATE_INPUT_REQUIRED' } });
    const replied = await rpc(outbound, 'SendMessage', message('continue', { taskId: task.id, contextId: task.contextId }));
    expect(replied.body.result.task).toMatchObject({ id: task.id, contextId: task.contextId });
    expect((await rpc(outbound, 'CancelTask', { tenant: '', id: task.id })).body.result.status.state).toBe('TASK_STATE_CANCELED');
    expect((await rpc(outbound, 'GetTask', { id: task.id })).body.result.status.state).toBe('TASK_STATE_CANCELED');
    // Each token goes only where it belongs.
    expect(calls.every((c) => c.auth === (c.url.startsWith(app.storageApiBaseUrl) ? 'Bearer SYSTEM' : 'Bearer USER'))).toBe(true);
  });
  it('continues a conversation that Jira refers to only by its context after a task ended', async () => {
    const { outbound } = atlassian();
    const { task } = (await rpc(outbound, 'SendMessage', message('You have been assigned'))).body.result;
    await rpc(outbound, 'CancelTask', { id: task.id });
    const next = (await rpc(outbound, 'SendMessage', message('continue', { contextId: task.contextId, parts: [{ text: 'continue' }] }))).body.result.task;
    expect(next).toMatchObject({ contextId: task.contextId, status: { state: 'TASK_STATE_INPUT_REQUIRED' } });
    expect(next.id).not.toBe(task.id);
  });
  it('gives standard errors', async () => {
    const { outbound } = atlassian();
    expect((await rpc(outbound, 'GetTask', { id: 'task-missing' })).body.error.code).toBe(-32001);
    expect((await rpc(outbound, 'Nope', {})).body.error.code).toBe(-32601);
    expect((await rpc(outbound, 'GetTask', { id: '../x' })).body.error.code).toBe(-32602);
    expect((await rpc(outbound, 'SendMessage', message('hi', { parts: [{ text: 'hi' }] }))).body.result.task.status).toMatchObject({ state: 'TASK_STATE_REJECTED', message: { parts: [{ text: expect.stringMatching(/Assign AIxLab/) }] } });
  });
  it('tells someone without access nothing about the work item', async () => {
    const { outbound } = atlassian(false);
    const { body } = await rpc(outbound, 'SendMessage', message('You have been assigned'));
    expect(body.result.task.status.message.parts[0].text).toBe('You do not have access to this work item');
    expect(JSON.stringify(body)).not.toContain('Improve activation');
  });
});
