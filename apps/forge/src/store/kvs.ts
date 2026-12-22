// Forge KVS store. Forge isolates keys per installation, which provides tenant separation.
import { kvs } from '@forge/kvs';
import type { Decision } from '../domain/types';
import type { DecisionStore } from './types';

const key = (issueId: string) => `decision:issue:${issueId}`;

export const kvsStore: DecisionStore = {
  getByIssue: async (issueId) => ((await kvs.get(key(issueId))) as Decision | undefined) ?? null,
  save: async (decision) => { await kvs.set(key(decision.issueId), decision); },
};
