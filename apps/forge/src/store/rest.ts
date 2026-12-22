// The same Forge storage, reached over REST by the remote agent. The agent itself keeps no data.
import { ConflictError, type Backend, type Row } from './backend';

/** `base` and `token` come from Atlassian with every request and are used for that request only. */
export function restBackend(base: string, token: string, request: typeof fetch = fetch): Backend {
  const call = async (operation: string, body: unknown) => {
    const response = await request(`${base}/kvs/v1/${operation}`, {
      method: 'POST', headers: { Accept: 'application/json', 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }, body: JSON.stringify(body),
    });
    const text = await response.text();
    const data = text ? JSON.parse(text) : null;
    if (response.ok) return data;
    if (response.status === 404) return null;
    throw new Error(`Storage returned ${response.status} ${String(data?.code ?? '').slice(0, 60)}`);
  };
  const get = async (entityName: string, key: string): Promise<Row | null> => (await call('entity/get', { entityName, key }))?.value ?? null;
  return {
    get,
    commit: async (writes) => {
      try {
        await call('transaction', {
          set: writes.map((w) => ({
            entityName: w.entity, key: w.key, value: w.row,
            conditions: { and: [w.expect === null ? { property: 'version', condition: 'NOT_EXISTS', values: [true] } : { property: 'version', condition: 'EQUAL_TO', values: [w.expect] }] },
          })),
        });
      } catch (error) {
        const current = await Promise.all(writes.map((w) => get(w.entity, w.key)));
        if (current.some((row, i) => (row?.version ?? null) !== writes[i]!.expect)) throw new ConflictError('The record changed');
        throw error;
      }
    },
    list: async (entityName, group, limit) => ((await call('entity/query', { entityName, indexName: 'by-group', partition: [group], sort: 'DESC', limit }))?.data ?? []).map((r: { value: Row }) => r.value),
    legacyDraft: async () => undefined, // Milestone 1 drafts are moved by the panel
    dropLegacyDraft: async () => {},
  };
}
