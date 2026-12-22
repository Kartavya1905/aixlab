// Agent2Agent 1.0 over JSON-RPC: the subset Jira uses. Keeps no state between requests.
import { z } from 'zod';
import { cancelTask, getTask, receive, TaskNotFound, type TaskView } from '../../forge/src/agent/tasks';
import { AccessError, UserError, type Deps } from '../../forge/src/service';

const id = z.string().regex(/^[A-Za-z0-9:_-]{1,80}$/);
const optionalId = z.union([id, z.literal('')]).nullish().transform((v) => v || null);
const request = z.object({ jsonrpc: z.literal('2.0'), id: z.union([z.string(), z.number()]).nullable(), method: z.string(), params: z.unknown() });
const sendParams = z.object({
  message: z.object({
    messageId: id, taskId: optionalId, contextId: optionalId,
    parts: z.array(z.object({ text: z.string().max(20_000).optional(), data: z.unknown().optional() })).max(20),
  }),
});
const issueData = z.object({ issue: z.object({ id: z.coerce.string().regex(/^\d+$/) }) });

const STATES = { 'input-required': 'TASK_STATE_INPUT_REQUIRED', completed: 'TASK_STATE_COMPLETED', canceled: 'TASK_STATE_CANCELED', rejected: 'TASK_STATE_REJECTED' } as const;

function toTask(task: Omit<TaskView, 'state'> & { state: keyof typeof STATES }) {
  return {
    id: task.id, contextId: task.contextId,
    status: {
      state: STATES[task.state], timestamp: task.updatedAt,
      message: { messageId: crypto.randomUUID(), role: 'ROLE_AGENT', taskId: task.id, contextId: task.contextId, parts: [{ text: task.text, mediaType: 'text/markdown' }] },
    },
    artifacts: [], history: [],
  };
}

export async function handleRpc(body: unknown, deps: Deps): Promise<unknown> {
  const parsed = request.safeParse(body);
  if (!parsed.success) return { jsonrpc: '2.0', id: null, error: { code: -32600, message: 'Invalid request' } };
  const { method, params, id: rpcId } = parsed.data;
  const ok = (result: unknown) => ({ jsonrpc: '2.0', id: rpcId, result });
  const fail = (code: number, message: string) => ({ jsonrpc: '2.0', id: rpcId, error: { code, message } });
  try {
    if (method === 'SendMessage') {
      const { message } = sendParams.parse(params);
      const issue = message.parts.map((p) => issueData.safeParse(p.data)).find((r) => r.success);
      const text = message.parts.map((p) => p.text ?? '').join('\n').trim();
      return ok({ task: toTask(await receive(deps, { messageId: message.messageId, taskId: message.taskId, contextId: message.contextId, issueId: issue?.data?.issue.id ?? null, text })) });
    }
    if (method === 'GetTask') return ok(toTask(await getTask(deps, z.object({ id }).parse(params).id)));
    if (method === 'CancelTask') return ok(toTask(await cancelTask(deps, z.object({ id }).parse(params).id)));
    return fail(-32601, 'Method not found');
  } catch (error) {
    // Jira shows a bare "Something went wrong" for protocol errors, so a problem the person can fix is sent as a normal reply.
    if (method === 'SendMessage' && (error instanceof AccessError || error instanceof UserError)) {
      const taskId = `task-${crypto.randomUUID()}`;
      return ok({ task: toTask({ id: taskId, contextId: taskId, updatedAt: deps.now().toISOString(), state: 'rejected', text: error.message }) });
    }
    if (error instanceof z.ZodError) return fail(-32602, 'Invalid parameters');
    if (error instanceof TaskNotFound) return fail(-32001, 'Task not found');
    if (error instanceof AccessError || error instanceof UserError) return fail(-32602, error.message);
    console.error('request failed', method, error instanceof Error ? error.message : 'unknown');
    return fail(-32603, 'AIxLab could not finish that. Please try again.');
  }
}
