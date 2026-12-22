// Running a test: approval creates real Jira work, and the result updates what the team believes.
import { bestAction, priorBeliefs, update } from './engine/decision';
import { CAUSAL_LIMITS, compare, toCandidate } from './engine/experiment';
import { WORK_LABEL } from './context/jira-work';
import { plain } from './domain/text';
import { SCHEMA, type Decision, type Experiment } from './domain/types';
import { confirmedDecision, requireEdit, UserError, type Deps } from './service';

interface Target { requestId: string; experimentId: string; version: number }
interface Step { role: string; summary: string; description: string[] }

/** The work a test needs. Only tests that compare two groups get a comparison group. */
export function workPlan(decision: Decision, experiment: Experiment): Step[] {
  const d = experiment.design;
  const plan = compare(decision, [{ ...experiment, status: 'proposed' }])?.plan ?? [];
  const action = (id: string) => decision.actions.find((a) => a.id === id)!.name;
  const then = plan.map((p) => `${p.outcomeId === 'yes' ? 'If yes' : 'If no'}, the best choice is: ${action(p.actionId)}`);
  const step = (role: string, ...description: string[]): Step => ({ role, summary: `${role}: ${d.name}`, description });
  const run = d.kind === 'interview' || d.kind === 'observational'
    ? [step('Run the test', d.method, `Who takes part: ${d.audience}`)]
    : [
      step('Treatment', d.method, `Who takes part: ${d.audience}`),
      step('Comparison group', d.kind === 'operational'
        ? 'Record how things work today, before the change, using the same measure.'
        : 'Keep a similar group on the current version. Choose who goes in which group at random.', `Same measure for both: ${d.measure}`),
    ];
  return [
    step('Experiment', `Decision: ${decision.question}`, d.method, `Counts as "yes": ${d.yesResult}`, ...then, CAUSAL_LIMITS[d.kind]),
    ...run,
    step('Measurement', `Count or record: ${d.measure}`, `Agreed before the start, this counts as "yes": ${d.yesResult}`),
    step('Review', 'Check that the test ran as planned and that nothing else changed at the same time.', CAUSAL_LIMITS[d.kind]),
    step('Outcome reporting', `Open the AIxLab panel on ${decision.issueKey} and record the result: yes, no or inconclusive. AIxLab then updates the decision.`),
  ];
}

const labelFor = (e: Experiment) => `${WORK_LABEL}${e.id.replace(/[^A-Za-z0-9]+/g, '-')}`;

async function load(deps: Deps, issueId: string, target: Target) {
  await deps.readIssue(issueId);
  await requireEdit(deps, issueId);
  const decision = await confirmedDecision(deps, issueId);
  const experiment = await deps.repo.get('experiment', target.experimentId);
  if (experiment?.decisionId !== decision.id) throw new UserError('That test does not belong to this decision.');
  return { decision, experiment };
}

/** Safe to call again after a failure: only missing work items are created. */
export async function approveExperiment(deps: Deps, issueId: string, target: Target): Promise<void> {
  const { decision, experiment } = await load(deps, issueId, target);
  if (experiment.status === 'running') return;
  if (experiment.status !== 'proposed' && experiment.status !== 'approved') throw new UserError('This test is already closed.');
  if (!toCandidate(decision, experiment)) throw new UserError('Add your estimates for this test first.');
  const others = (await deps.repo.list('experiment', decision.id)).filter((e) => e.id !== experiment.id);
  if (others.some((e) => e.status === 'approved' || e.status === 'running')) throw new UserError('Another test is already running. Finish it first, so you know what each result means.');

  // An unfinished attempt may still be creating items. Wait before taking over, or items could be made twice.
  if (experiment.status === 'approved' && !experiment.work.length && deps.now().getTime() - Date.parse(experiment.updatedAt) < 60_000) {
    throw new UserError('Jira work items are still being created. Try again in a minute.');
  }

  // Claim first. Of two people approving together, one gets a conflict here and creates nothing.
  const at = deps.now().toISOString();
  const claimed = { ...experiment, version: target.version, status: 'approved' as const, updatedAt: at };
  if (!(await deps.repo.apply({ id: target.requestId, actor: deps.actor, action: 'test-approved', at, decisionId: decision.id }, [{ entity: 'experiment', record: claimed }]))) return;

  const label = labelFor(experiment);
  const project = decision.issueKey.slice(0, decision.issueKey.lastIndexOf('-'));
  const existing = new Map((await deps.work.find(label)).map((w) => [w.summary, w.key]));
  const [main, ...steps] = workPlan(decision, experiment);
  const make = async (step: Step, parent: string | null) => ({ role: step.role, key: existing.get(step.summary) ?? await deps.work.create({ project, parent, label, summary: step.summary, description: step.description }) });
  const root = await make(main!, null);
  if (!existing.has(main!.summary)) await deps.work.link(decision.issueKey, root.key);
  const made = await Promise.allSettled(steps.map((s) => make(s, root.key)));
  const work = [root, ...made.flatMap((m) => (m.status === 'fulfilled' ? [m.value] : []))];
  const failed = made.length + 1 - work.length;
  await deps.repo.apply({ id: `${target.requestId}-work`, actor: deps.actor, action: failed ? 'work-incomplete' : 'work-created', at: deps.now().toISOString(), decisionId: decision.id },
    [{ entity: 'experiment', record: { ...claimed, version: target.version + 1, work, status: failed ? 'approved' : 'running' } }]);
  if (failed) throw new UserError(`Jira did not create ${failed} of the work items. Try again to create the missing ones.`);
}

export interface ResultInput extends Target { outcome: 'yes' | 'no' | 'inconclusive'; note: string; synthetic: boolean }

export async function submitResult(deps: Deps, issueId: string, input: ResultInput): Promise<void> {
  const { decision, experiment } = await load(deps, issueId, input);
  if (experiment.status !== 'running') throw new UserError('This test is not running.');
  const candidate = toCandidate(decision, experiment);
  if (!candidate) throw new UserError('The explanations changed after this test was estimated, so its result cannot be used.');
  const before = priorBeliefs(decision.hypotheses);
  let after = before;
  if (input.outcome !== 'inconclusive') {
    const { probability, posterior } = update(before, candidate.outcomes.find((o) => o.id === input.outcome)!.likelihood);
    if (probability <= 0) throw new UserError('Your estimates said this result could not happen. Record it as inconclusive, then correct the estimates.');
    after = posterior;
  }
  // The explanation a "yes" speaks for: the one under which "yes" was judged most likely.
  const yes = candidate.outcomes.find((o) => o.id === 'yes')!.likelihood;
  const tested = decision.hypotheses.reduce((a, b) => (yes[b.id]! > yes[a.id]! ? b : a));
  const at = deps.now().toISOString();
  const updated: Decision = {
    ...decision, updatedAt: at,
    // Worked out from the team's own estimates and this result, so "estimated", not "measured".
    hypotheses: input.outcome === 'inconclusive' ? decision.hypotheses : decision.hypotheses.map((h) => ({ ...h, prior: after[h.id]!, priorSource: 'estimated' as const })),
  };
  const choiceBefore = bestAction(decision.actions, before).action.name;
  const choiceAfter = bestAction(decision.actions, after).action.name;
  const applied = await deps.repo.apply({ id: input.requestId, actor: deps.actor, action: 'result-recorded', at, decisionId: decision.id }, [
    { entity: 'decision', record: updated },
    {
      entity: 'experiment',
      record: {
        ...experiment, version: input.version, status: 'finished', updatedAt: at,
        result: {
          outcomeId: input.outcome === 'inconclusive' ? null : input.outcome, synthetic: input.synthetic, note: input.note.trim(), recordedAt: at,
          beliefs: decision.hypotheses.map((h) => ({ statement: h.statement, before: before[h.id]!, after: after[h.id]! })), choiceBefore, choiceAfter,
        },
      },
    },
    {
      entity: 'finding',
      record: {
        schema: SCHEMA, id: `finding-${experiment.id}`, version: 0, decisionId: decision.id, issueId: decision.issueId, issueKey: decision.issueKey,
        testName: experiment.design.name, kind: experiment.design.kind, outcome: input.outcome === 'inconclusive' ? 'inconclusive' : input.outcome === 'yes' ? 'supported' : 'contradicted',
        context: { population: experiment.design.audience, mechanism: tested.statement, metric: experiment.design.measure }, observedAt: at, synthetic: input.synthetic,
      },
    },
  ]);
  const root = experiment.work[0]?.key;
  if (!applied || !root) return;
  const outcome = input.outcome === 'inconclusive' ? 'inconclusive, so nothing the team believed has changed' : input.outcome;
  const text = `${input.synthetic ? '[Synthetic test data] ' : ''}Result recorded in AIxLab: ${outcome}. Best choice now: ${plain(choiceAfter)}.`;
  // The result is already saved; a missing comment must not make it look lost.
  await deps.work.comment(root, text).catch((error: unknown) => console.warn('result comment failed', error instanceof Error ? error.message : 'unknown'));
}
