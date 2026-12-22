// Agent coordinator: what the assigned agent says and accepts at each point of the workflow.
// Everything is worked out from the saved decision, so the agent and the panel can never disagree.
import type { Decision, Experiment } from '../domain/types';
import { plain, shares } from '../domain/text';
import type { Analysis } from '../engine/analysis';
import type { Advice } from '../engine/experiment';

export interface Situation { decision: Decision | null; analysis: Analysis | null; experiments: Experiment[]; advice: Advice | null }
export type Stage = 'set-up' | 'estimate' | 'find-test' | 'approve' | 'resume' | 'report' | 'done';
export interface Step { stage: Stage; text: string; experiment?: Experiment }
export type Command = { kind: 'stop' } | { kind: 'approve' } | { kind: 'decline' } | { kind: 'result'; outcome: 'yes' | 'no' | 'inconclusive'; synthetic: boolean };

const PANEL = 'the AIxLab panel on this work item';

export function nextStep({ decision, analysis, experiments, advice }: Situation): Step {
  if (!decision?.confirmed) {
    return { stage: 'set-up', text: `**I need your options first.** Open ${PANEL} (use the apps button beside the title if you cannot see it), choose **Suggest these with Rovo** and confirm what fits. Then reply **continue** here.` };
  }
  const action = (id: string) => plain(decision.actions.find((a) => a.id === id)!.name);
  const running = experiments.find((e) => e.status === 'running');
  if (running) {
    return {
      stage: 'report', experiment: running,
      text: `**Waiting for the result of “${running.design.name}”.** The work is in ${running.work[0]?.key ?? 'Jira'}.\n\nDid you see this: “${plain(running.design.yesResult)}”?\n\nReply **yes**, **no** or **inconclusive**.`,
    };
  }
  const unfinished = experiments.find((e) => e.status === 'approved');
  if (unfinished) return { stage: 'resume', experiment: unfinished, text: `**Some Jira work items for “${unfinished.design.name}” are missing.** Reply **approve** to create them.` };
  if (!analysis) return { stage: 'estimate', text: `**I need your estimates.** Add them in ${PANEL}: how likely each explanation is, and how well each option would work. Then reply **continue** here.` };

  const learned = experiments.filter((e) => e.result).sort((a, b) => b.result!.recordedAt.localeCompare(a.result!.recordedAt))[0]?.result;
  const test = learned?.synthetic ? 'The last test (made-up data)' : 'The last test';
  const lesson = !learned ? '' : learned.outcomeId === null
    ? `${test} was inconclusive, so your beliefs have not changed.\n\n`
    : learned.choiceBefore === learned.choiceAfter
      ? `${test} confirmed the choice: **${plain(learned.choiceAfter)}**.\n\n`
      : `${test} changed the choice from “${plain(learned.choiceBefore)}” to **${plain(learned.choiceAfter)}**.\n\n`;
  const best = action(analysis.bestActionId);
  if (analysis.unknowns.length === 0) {
    return { stage: 'done', text: `${lesson}**Act now: ${best}.** Further experimentation is not worth the cost, because no answer to your open questions would change the choice.` };
  }
  if (advice?.kind === 'act-now') return { stage: 'done', text: `${lesson}**Act now: ${best}.** Further experimentation is not worth the cost: every test you compared costs more than it would teach you.` };
  const chosen = experiments.find((e) => e.id === advice?.experimentId);
  if (!advice || !chosen) {
    if (learned) return { stage: 'done', text: `${lesson}**Best choice now: ${best}.** You can compare another test in ${PANEL}.` };
    return { stage: 'find-test', text: `**Best choice today: ${best}.** One open question could change that. Add a test and its estimates in ${PANEL}, then reply **continue** here.` };
  }
  const likely = shares(advice.plan.map((p) => p.probability));
  return {
    stage: 'approve', experiment: chosen,
    text: [
      `${lesson}**I recommend one small test first: ${chosen.design.name}.**`, chosen.design.method,
      advice.plan.map((p, i) => `- ${p.outcomeId === 'yes' ? `If you see “${plain(chosen.design.yesResult)}”` : 'If you do not'} (${likely[i]} likely): ${action(p.actionId)}`).join('\n'),
      'Reply **approve** and I will create the Jira work items for it. Reply **decline** to act without testing.',
    ].join('\n\n'),
  };
}

/** Understands only plain, exact answers. Anything unclear changes nothing. */
export function parseReply(raw: string, stage: Stage): Command | null {
  const synthetic = /\bsynthetic\b/i.test(raw);
  const said = raw.toLowerCase().replace(/\bsynthetic\b|[^a-z\s]/g, ' ').replace(/\s+/g, ' ').trim();
  if (said === 'stop' || said === 'cancel') return { kind: 'stop' };
  if (stage === 'approve' || stage === 'resume') {
    if (['approve', 'approved', 'yes', 'yes approve', 'i approve'].includes(said)) return { kind: 'approve' };
    if (stage === 'approve' && ['decline', 'declined', 'no', 'reject'].includes(said)) return { kind: 'decline' };
  }
  if (stage === 'report' && (said === 'yes' || said === 'no' || said === 'inconclusive')) return { kind: 'result', outcome: said, synthetic };
  return null;
}
