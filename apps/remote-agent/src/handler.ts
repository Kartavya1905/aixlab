// One request in, one reply out, using web standards only, so it runs on any host.
import type { JWTVerifyGetKey } from 'jose';
import type { JiraFetch } from '../../forge/src/context/http';
import { canEditIssue, jiraSource, readIssue } from '../../forge/src/context/jira';
import { jiraWork } from '../../forge/src/context/jira-work';
import type { Deps } from '../../forge/src/service';
import { Repository } from '../../forge/src/store/repository';
import { restBackend } from '../../forge/src/store/rest';
import { handleRpc } from './a2a';
import { Unauthorized, verify, type Invocation } from './invocation';

const MAX_BODY = 256 * 1024;
const TIMEOUT_MS = 20_000; // Jira allows 55 seconds for the whole reply

/** Only Jira and AIxLab's own records are read here. Teamwork Graph data never leaves Forge. */
function dependencies(call: Invocation, request: typeof fetch): Deps {
  const jira: JiraFetch = (path, init) => request(call.jiraBase + path, {
    ...init, redirect: 'error', signal: AbortSignal.timeout(TIMEOUT_MS),
    headers: { Accept: 'application/json', Authorization: `Bearer ${call.userToken}`, ...(init ? { 'Content-Type': 'application/json' } : {}) },
  });
  return {
    repo: new Repository(restBackend(call.storageBase, call.systemToken, (url, init) => request(url, { ...init, redirect: 'error', signal: AbortSignal.timeout(TIMEOUT_MS) }))),
    actor: call.actor, now: () => new Date(), work: jiraWork(jira),
    readIssue: (id) => readIssue(jira, id, call.siteUrl), canEdit: (id) => canEditIssue(jira, id),
    readDetails: async () => ({}), sources: [jiraSource(jira, call.siteUrl)],
  };
}

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });

export async function handle(request: Request, keys: JWTVerifyGetKey, outbound: typeof fetch = fetch): Promise<Response> {
  const { pathname } = new URL(request.url);
  if (request.method === 'GET' && pathname === '/healthz') return new Response(null, { status: 204 });
  if (request.method !== 'POST' || pathname !== '/a2a') return new Response(null, { status: 404 });
  let call: Invocation;
  try {
    call = await verify(request.headers, keys);
  } catch (error) {
    console.warn('rejected request:', error instanceof Unauthorized ? error.message : 'malformed');
    return new Response(null, { status: 401 });
  }
  const text = await request.text();
  if (text.length > MAX_BODY) return new Response(null, { status: 413 });
  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    return json({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } });
  }
  const started = Date.now();
  const reply = await handleRpc(body, dependencies(call, outbound)) as { error?: { code: number }; result?: any };
  // Method, state and time only: never message text, names or tokens.
  console.log(JSON.stringify({ method: (body as { method?: unknown })?.method, state: (reply.result?.task ?? reply.result)?.status?.state, error: reply.error?.code, ms: Date.now() - started }));
  return json(reply);
}
