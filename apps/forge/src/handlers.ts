// Every request the panel can make: validated input in, plain reply out. Forge and the local preview share this.
import { z } from 'zod';
import { experimentDesign } from './domain/types';
import { AccessError, addExperiment, confirmDecision, discardProposal, estimateExperiment, loadContext, loadPanel, removeExperiment, setEstimates, startDecision, UserError, type Deps } from './service';
import { loadFindings } from './learning';
import { approveExperiment, submitResult } from './run';
import { ConflictError } from './store/backend';
import { ValidationError } from './store/repository';

export type Reply = { ok: true; data: unknown } | { ok: false; error: string; conflict?: true };
type Handler = (deps: Deps, issueId: string, payload: unknown) => Promise<Reply>;

export function explain(name: string, error: unknown): { error: string; conflict?: true } {
  if (error instanceof AccessError || error instanceof UserError) return { error: error.message };
  if (error instanceof ValidationError) return { error: 'Please check what you entered: something is empty, repeated or too long.' };
  if (error instanceof ConflictError) return { conflict: true, error: 'Someone else changed this decision. The latest version is shown now; please try again.' };
  console.error(`${name} failed`, error instanceof Error ? error.message : 'unknown');
  return { error: 'AIxLab could not finish that. Please try again.' };
}

const handle = <P, T>(name: string, input: z.ZodType<P>, run: (deps: Deps, issueId: string, payload: P) => Promise<T>): Handler =>
  async (deps, issueId, payload) => {
    const parsed = input.safeParse(payload);
    if (!parsed.success) return { ok: false, error: 'That request was not valid.' };
    try {
      return { ok: true, data: await run(deps, issueId, parsed.data) };
    } catch (error) {
      return { ok: false, ...explain(name, error) };
    }
  };

const strings = z.array(z.string()).max(10);
const numbers = z.record(z.string().max(120), z.number());
const target = { requestId: z.uuid(), experimentId: z.string().max(120), version: z.number().int().min(1) };

export const handlers: Record<string, Handler> = {
  loadPanel: handle('loadPanel', z.unknown(), loadPanel),
  loadContext: handle('loadContext', z.unknown(), loadContext),
  loadFindings: handle('loadFindings', z.unknown(), loadFindings),
  startDecision: handle('startDecision', z.unknown(), startDecision),
  confirmDecision: handle('confirmDecision', z.object({
    requestId: z.uuid(), version: z.number().int().min(1), objective: z.string(), actions: strings.min(2).max(5),
    hypotheses: z.array(z.object({
      statement: z.string(), prediction: z.string(), observable: z.string(), assumptions: strings, supporting: strings, conflicting: strings,
    })).min(2).max(5),
  }), confirmDecision),
  discardProposal: handle('discardProposal', z.object({ requestId: z.uuid(), version: z.number().int().min(1) }), discardProposal),
  setEstimates: handle('setEstimates', z.object({
    requestId: z.uuid(), version: z.number().int().min(1), priors: numbers, utilities: z.record(z.string().max(120), numbers),
  }), setEstimates),
  addExperiment: handle('addExperiment', z.object({ requestId: z.uuid(), design: experimentDesign }), addExperiment),
  estimateExperiment: handle('estimateExperiment', z.object({ ...target, chanceOfYes: numbers, cost: z.number(), delayCost: z.number(), downside: z.number() }), estimateExperiment),
  approveExperiment: handle('approveExperiment', z.object(target), approveExperiment),
  submitResult: handle('submitResult', z.object({ ...target, outcome: z.enum(['yes', 'no', 'inconclusive']), note: z.string().max(2000), synthetic: z.boolean() }), submitResult),
  removeExperiment: handle('removeExperiment', z.object(target), removeExperiment),
};
