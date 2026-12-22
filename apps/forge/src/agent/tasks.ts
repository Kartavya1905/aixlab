// The assigned agent's conversations. A task stores only what cannot be worked out: whose it is, and whether it ended.
import { SCHEMA, type AgentTask } from '../domain/types';
import { plain } from '../domain/text';
import { describeFinding } from '../engine/finding';
import { loadFindings } from '../learning';
import { approveExperiment, submitResult } from '../run';
import { AccessError, loadPanel, startDecision, UserError, type Deps } from '../service';
import { ConflictError } from '../store/backend';
import { nextStep, parseReply } from './coordinator';

export type TaskView = { id: string; contextId: string; updatedAt: string; state: 'input-required' | 'completed' | 'canceled'; text: string };
export interface UserMessage { messageId: string; taskId: string | null; contextId: string | null; issueId: string | null; text: string }
export class TaskNotFound extends Error {}

const save = (deps: Deps, task: AgentTask, requestId: string, action: string, change: Partial<AgentTask>) =>
  deps.repo.apply({ id: requestId, actor: deps.actor, action, at: deps.now().toISOString(), decisionId: task.decisionId },
    [{ entity: 'agent-task', record: { ...task, ...change, updatedAt: deps.now().toISOString() } }]);

/** Reading the work item as this person is the access check: no view permission, no task. */
async function open(deps: Deps, taskId: string): Promise<AgentTask> {
  const task = await deps.repo.get('agent-task', taskId);
  if (!task) throw new TaskNotFound();
  await deps.readIssue(task.issueId).catch((error) => { throw error instanceof AccessError ? new TaskNotFound() : error; });
  return task;
}

async function view(deps: Deps, task: AgentTask, note = ''): Promise<TaskView> {
  const base = { id: task.id, contextId: task.contextId, updatedAt: task.updatedAt };
  if (task.cancelled) return { ...base, state: 'canceled', text: 'Stopped. The decision and any work items stay as they are.' };
  if (task.final) return { ...base, state: 'completed', text: task.final };
  const step = nextStep(await loadPanel(deps, task.issueId));
  if (step.stage === 'done') {
    // Two readers may finish the same task together; the first one's words stand, and both see the same decision.
    await save(deps, task, 'agent-finished-' + task.id, 'agent-finished', { final: step.text }).catch((e) => { if (!(e instanceof ConflictError)) throw e; });
    return { ...base, state: 'completed', text: note + step.text };
  }
  // Before the team spends anything on a test, mention the closest earlier result.
  const [earlier] = step.stage === 'approve' || step.stage === 'find-test' ? await loadFindings(deps, task.issueId) : [];
  const learned = earlier ? `\n\n**Learned elsewhere.** ${describeFinding(earlier)}` : '';
  return { ...base, state: 'input-required', text: `${note}${step.text}${learned}\n\nReply **stop** to end this session.` };
}

export const getTask = async (deps: Deps, taskId: string) => view(deps, await open(deps, taskId));

export async function cancelTask(deps: Deps, taskId: string): Promise<TaskView> {
  for (let attempt = 1; ; attempt++) {
    const task = await open(deps, taskId);
    if (task.cancelled || task.final) return view(deps, task);
    try {
      await save(deps, task, 'agent-cancelled-' + task.id, 'agent-cancelled', { cancelled: true });
    } catch (error) {
      // A message was being handled at the same moment. Read the task again so the stop is not lost.
      if (error instanceof ConflictError && attempt < 4) continue;
      throw error;
    }
  }
}

async function begin(deps: Deps, message: UserMessage): Promise<AgentTask> {
  // The task id comes from the message id, so a repeated delivery finds the same task.
  const id = `task-${message.messageId}`;
  const existing = await deps.repo.get('agent-task', id);
  if (existing) return open(deps, id);
  // After a task ends, Jira sends only the conversation id, which is the id of the conversation's first task.
  const issueId = message.issueId ?? (message.contextId ? (await deps.repo.get('agent-task', message.contextId))?.issueId : null);
  if (!issueId) throw new UserError('Assign AIxLab to a Jira work item, or mention it there.');
  const decision = await startDecision(deps, issueId);
  const at = deps.now().toISOString();
  await deps.repo.apply({ id, actor: deps.actor, action: 'agent-assigned', at, decisionId: decision.id }, [{
    entity: 'agent-task',
    record: { schema: SCHEMA, id, version: 0, decisionId: decision.id, issueId: decision.issueId, contextId: message.contextId ?? id, updatedAt: at, cancelled: false, lastMessageId: message.messageId, final: null },
  }]);
  return (await deps.repo.get('agent-task', id))!;
}

export async function receive(deps: Deps, message: UserMessage): Promise<TaskView> {
  if (!message.taskId) return view(deps, await begin(deps, message));
  const task = await open(deps, message.taskId);
  // A finished conversation stays finished; a new message in it starts a new task on the same work item.
  if (task.cancelled || task.final) return view(deps, await begin(deps, { ...message, taskId: null, contextId: task.contextId, issueId: task.issueId }));
  if (task.lastMessageId === message.messageId) return view(deps, task);

  const step = nextStep(await loadPanel(deps, task.issueId));
  const command = parseReply(message.text, step.stage);
  // Marked as handled before acting: if this message is delivered twice, "yes" cannot answer two questions.
  await save(deps, task, `agent-message-${message.messageId}`, 'agent-message', { lastMessageId: message.messageId });
  const current = (await deps.repo.get('agent-task', task.id))!;
  if (!command) {
    const asked = step.stage === 'approve' || step.stage === 'resume' || step.stage === 'report';
    return view(deps, current, asked ? 'I did not understand that, so nothing has changed.\n\n' : '');
  }
  if (command.kind === 'stop') return cancelTask(deps, task.id);
  if (command.kind === 'decline') {
    const best = (await loadPanel(deps, task.issueId)).analysis!.bestActionId;
    const decision = await deps.repo.decisionForIssue(task.issueId, deps.now());
    const text = `No test was started. **Best choice today: ${plain(decision!.actions.find((a) => a.id === best)!.name)}.**`;
    await save(deps, current, `agent-declined-${message.messageId}`, 'agent-finished', { final: text });
    return view(deps, (await deps.repo.get('agent-task', task.id))!);
  }
  const target = { requestId: message.messageId, experimentId: step.experiment!.id, version: step.experiment!.version };
  try {
    if (command.kind === 'approve') await approveExperiment(deps, task.issueId, target);
    else await submitResult(deps, task.issueId, { ...target, outcome: command.outcome, note: 'Reported to the AIxLab agent', synthetic: command.synthetic });
  } catch (error) {
    if (error instanceof UserError || error instanceof AccessError) return view(deps, current, `${error.message}\n\n`);
    if (error instanceof ConflictError) return view(deps, current, 'Someone changed this decision at the same moment, so nothing was done. Here is the latest.\n\n');
    throw error;
  }
  return view(deps, current);
}
