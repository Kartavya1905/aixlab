// Real MCP client check. Lists AIxLab's tools through Atlassian's MCP server and calls each one.
// Usage: node scripts/mcp-check.mjs TD-23 [explanation to look up]   (prints a sign-in address to open in Chrome)
// Checks the production tools. Add --development to check the development ones.
// The access token stays in memory and is never printed or saved.
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';

const require = createRequire(fileURLToPath(new URL('../.tools/package.json', import.meta.url)));
const load = (name) => import(pathToFileURL(require.resolve(`@modelcontextprotocol/sdk/${name}`)).href);
const { Client } = await load('client/index.js');
const { StreamableHTTPClientTransport } = await load('client/streamableHttp.js');
const { UnauthorizedError } = await load('client/auth.js');

const ENDPOINT = new URL('https://mcp.atlassian.com/forge/ed88260e-efd1-49be-9c8c-72747f74b035');
const PORT = 5192;
const redirectUrl = `http://localhost:${PORT}/callback`;
const development = process.argv.includes('--development');
const [issueKey = 'TD-23', explanation = 'Requests are sent back because of missing details'] = process.argv.slice(2).filter((a) => !a.startsWith('--'));

const state = crypto.randomUUID();
const code = new Promise((resolve, reject) => {
  const server = createServer((request, response) => {
    const url = new URL(request.url, redirectUrl);
    if (url.pathname !== '/callback') return response.writeHead(404).end();
    const good = url.searchParams.get('state') === state && url.searchParams.get('code');
    response.writeHead(good ? 200 : 400, { 'Content-Type': 'text/plain' }).end(good ? 'Connected. You can close this tab.' : 'Sign-in was not completed.');
    server.close();
    if (good) resolve(url.searchParams.get('code')); else reject(new Error(url.searchParams.get('error') ?? 'Sign-in failed'));
  }).listen(PORT, '127.0.0.1');
  server.unref();
});
code.catch(() => {});

let info, tokens, verifier;
const authProvider = {
  redirectUrl, state: () => state,
  clientMetadata: { client_name: 'AIxLab MCP check', redirect_uris: [redirectUrl], grant_types: ['authorization_code', 'refresh_token'], response_types: ['code'], token_endpoint_auth_method: 'none' },
  clientInformation: () => info, saveClientInformation: (v) => { info = v; },
  tokens: () => tokens, saveTokens: (v) => { tokens = v; },
  saveCodeVerifier: (v) => { verifier = v; }, codeVerifier: () => verifier,
  redirectToAuthorization: (url) => {
    // The library asks for everything the server offers, including writing. These tools only read.
    url.searchParams.set('scope', 'read:me read:account offline_access read:jira-work');
    console.log(`Open in Chrome: ${url}`);
  },
};
const connect = async () => {
  const client = new Client({ name: 'aixlab-mcp-check', version: '1.0.0' });
  const transport = new StreamableHTTPClientTransport(ENDPOINT, { authProvider });
  try {
    await client.connect(transport);
  } catch (error) {
    if (!(error instanceof UnauthorizedError)) throw error;
    const keepAlive = setInterval(() => {}, 1000); // the callback server alone does not hold the process open
    await transport.finishAuth(await code.finally(() => clearInterval(keepAlive)));
    return connect();
  }
  return client;
};
const client = await connect();
const { tools } = await client.listTools();
console.log('Tools:', tools.map((t) => t.name).join(', '));
const chosen = tools.filter((t) => t.name.endsWith('_development') === development);
if (chosen.length === 0) throw new Error('No AIxLab tools for this environment. Has an administrator switched them on?');
// Every tool once, then one deliberately wrong work item key.
const calls = chosen.map((tool) => [tool, tool.inputSchema.properties?.explanation ? { explanation } : { issueKey }]);
calls.push([chosen.find((t) => t.inputSchema.properties?.issueKey), { issueKey: 'NOPE-999999' }]);
for (const [tool, args] of calls) {
  const started = Date.now();
  const result = await client.callTool({ name: tool.name, arguments: args });
  console.log(`\n${tool.name} ${JSON.stringify(args)} (${Date.now() - started} ms)${result.isError ? ' ERROR' : ''}\n${result.content.map((c) => c.text ?? `[${c.type}]`).join('\n')}`);
}
await client.close();
