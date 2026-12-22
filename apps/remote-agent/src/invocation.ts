// Proves a request really came from Atlassian for this app, and extracts what it lets us do.
import { createRemoteJWKSet, jwtVerify, type JWTVerifyGetKey } from 'jose';

export const APP_ID = 'ari:cloud:ecosystem::app/ed88260e-efd1-49be-9c8c-72747f74b035';
export const atlassianKeys = createRemoteJWKSet(new URL('https://forge.cdn.prod.atlassian-dev.net/.well-known/jwks.json'));

export interface Invocation { actor: string; siteUrl: string; jiraBase: string; storageBase: string; userToken: string; systemToken: string }
export class Unauthorized extends Error {}

/** Tokens may be sent only to Atlassian, whatever an address in a request claims. */
function atlassianUrl(value: unknown): string {
  const url = new URL(String(value));
  const allowed = url.hostname === 'api.atlassian.com' || url.hostname.endsWith('.atlassian.net');
  if (url.protocol !== 'https:' || url.port || url.username || !allowed) throw new Unauthorized('Unexpected API address');
  return url.href.replace(/\/+$/, '');
}

export async function verify(headers: Headers, keys: JWTVerifyGetKey): Promise<Invocation> {
  const token = /^Bearer (.+)$/i.exec(headers.get('authorization') ?? '')?.[1];
  if (!token) throw new Unauthorized('No invocation token');
  const { payload } = await jwtVerify(token, keys, { audience: APP_ID, issuer: 'forge/invocation-token', algorithms: ['RS256'], requiredClaims: ['exp'] })
    .catch(() => { throw new Unauthorized('Invalid invocation token'); });
  const claims = payload as { principal?: string; app?: { id?: string; apiBaseUrl?: string; tenantApiBaseUrl?: string; storageApiBaseUrl?: string }; context?: { siteUrl?: string } };
  const userToken = headers.get('x-forge-oauth-user');
  const systemToken = headers.get('x-forge-oauth-system');
  if (claims.app?.id !== APP_ID || !claims.principal || !userToken || !systemToken) throw new Unauthorized('Incomplete invocation');
  return {
    actor: claims.principal, userToken, systemToken,
    siteUrl: claims.context?.siteUrl ? atlassianUrl(claims.context.siteUrl) : '',
    jiraBase: atlassianUrl(claims.app.tenantApiBaseUrl ?? claims.app.apiBaseUrl),
    storageBase: atlassianUrl(claims.app.storageApiBaseUrl),
  };
}
