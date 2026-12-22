// Agent coordinator: the experiment workflow as a pure state machine.
// The Jira panel and the assignable agent (Milestone 8) both drive this one machine.
import type { AgentTask } from '../domain/types';

export type TaskState = AgentTask['state'];

const TRANSITIONS = {
  'context-requested': { prepared: 'awaiting-objective' },
  'awaiting-objective': { 'objective-confirmed': 'evaluating' },
  evaluating: { 'experiment-recommended': 'awaiting-approval', 'act-now': 'completed' },
  'awaiting-approval': { approved: 'running', rejected: 'completed' },
  running: { 'result-submitted': 'updating' },
  updating: { 'learning-published': 'completed' },
  completed: {},
  cancelled: {},
} as const satisfies Record<TaskState, Partial<Record<string, TaskState>>>;

export type TaskEvent = 'prepared' | 'objective-confirmed' | 'experiment-recommended' | 'act-now'
  | 'approved' | 'rejected' | 'result-submitted' | 'learning-published' | 'cancel';

export const isTerminal = (s: TaskState) => s === 'completed' || s === 'cancelled';

export function advance(state: TaskState, event: TaskEvent): TaskState {
  if (event === 'cancel' && !isTerminal(state)) return 'cancelled';
  const next = (TRANSITIONS[state] as Partial<Record<TaskEvent, TaskState>>)[event];
  if (!next) throw new Error(`"${event}" is not allowed while ${state}`);
  return next;
}
