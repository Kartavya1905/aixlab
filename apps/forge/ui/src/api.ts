import { invoke } from '@forge/bridge';
import type { Evidence, SourceStatus } from '../../src/context/types';
import type { Decision } from '../../src/domain/types';
import type { Analysis } from '../../src/engine/analysis';

export interface HistoryItem { id: string; action: string; at: string }
export interface PanelData { issue: { key: string; summary: string }; decision: Decision | null; analysis: Analysis | null; history: HistoryItem[] }
export interface ContextData { evidence: Evidence[]; status: SourceStatus[] }
type Reply<T> = { ok: true; data: T } | { ok: false; error: string; conflict?: boolean };

export class ReplyError extends Error {
  constructor(message: string, readonly conflict: boolean) { super(message); }
}

export async function call<T>(name: string, payload?: Record<string, unknown>): Promise<T> {
  const reply = (await invoke(name, payload)) as Reply<T>;
  if (!reply.ok) throw new ReplyError(reply.error, reply.conflict === true);
  return reply.data;
}
