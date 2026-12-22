// LLM-only comparison: a language model sees the same estimates and makes the whole plan itself.
import type { Plan } from './strategies';
import type { World } from './scenarios';

export const MODEL = 'qwen2.5:7b';
const URL = 'http://127.0.0.1:11434/api/chat'; // Ollama on this computer: free, and nothing leaves the machine
const pct = (p: number) => `${Math.round(p * 100)}%`;

export function prompt({ model, tests }: World): string {
  return [
    'A team must choose one option. The result depends on which explanation is true. Before choosing, it may run at most one test, or act now.',
    'Goal: the highest average score after subtracting the cost of the test.', '', 'Explanations and how likely each is:',
    ...model.hypotheses.map((h) => `- ${h.id}: ${pct(h.prior)}`), '', 'Score of each option if an explanation is true (0 to 100):',
    ...model.actions.map((a) => `- ${a.id}: ${model.hypotheses.map((h) => `${Math.round(a.utility[h.id]!)} if ${h.id}`).join(', ')}`), '',
    'Tests, their cost in points, and the chance of a "yes" result:',
    ...tests.map((t) => `- ${t.id}: costs ${t.cost}; yes ${model.hypotheses.map((h) => `${pct(t.outcomes[0]!.likelihood[h.id]!)} if ${h.id}`).join(', ')}`), '',
    'Decide the best plan. "test" is a test id, or "none" to act now. "now" is the option to choose if no test is run. "yes" and "no" are the options to choose after each test result. Keep "reasoning" under 150 words.',
  ].join('\n');
}

export async function ask(w: World): Promise<Plan | null> {
  const option = { type: 'string', enum: w.model.actions.map((a) => a.id) };
  const response = await fetch(URL, {
    method: 'POST',
    body: JSON.stringify({
      model: MODEL, stream: false, messages: [{ role: 'user', content: prompt(w) }], options: { temperature: 0, seed: 1, num_predict: 3000, num_ctx: 4096 },
      format: {
        type: 'object', required: ['reasoning', 'test', 'now', 'yes', 'no'],
        properties: { reasoning: { type: 'string' }, test: { type: 'string', enum: ['none', ...w.tests.map((t) => t.id)] }, now: option, yes: option, no: option },
      },
    }),
  });
  if (!response.ok) throw new Error(`Ollama returned ${response.status}`);
  const reply = await response.json();
  if (reply.done_reason !== 'stop') console.error(`answer ended early: ${reply.done_reason}, ${reply.eval_count} tokens`);
  try {
    const { test, now, yes, no } = JSON.parse(reply.message.content);
    return { testId: test === 'none' ? null : test, now, yes, no };
  } catch {
    return null; // cut off or malformed
  }
}
