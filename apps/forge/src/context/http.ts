/** A Jira REST call made as the current user. Forge and the remote agent each supply their own. */
export type JiraFetch = (path: string, init?: { method: 'POST'; body: string }) => Promise<{ ok: boolean; status: number; json(): Promise<any> }>;

/** Builds a path whose inserted values are always encoded, so a value can never change where a request goes. */
export const path = (parts: TemplateStringsArray, ...values: string[]) =>
  parts.reduce((out, part, i) => out + encodeURIComponent(values[i - 1]!) + part);

export const post = (body: unknown) => ({ method: 'POST' as const, body: JSON.stringify(body) });
