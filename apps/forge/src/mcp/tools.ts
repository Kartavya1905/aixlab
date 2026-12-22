// MCP tools: read-only views of a decision for AI clients. The same code and permissions as the panel; nothing here can change data.
import type { Decision, Experiment } from '../domain/types';
import { plain } from '../domain/text';
import { describeFinding, matchTopic } from '../engine/finding';
import { allFindings, visible } from '../learning';
import { loadPanel, UserError, type Deps } from '../service';

const NUMBERS = 'Probabilities and scores are the team\'s own estimates, not measurements. AIxLab did not invent them.';
const about = (experiments: Experiment[]) => experiments.some((e) => e.result?.synthetic) ? `${NUMBERS} Warning: made-up results from a trial run are included, so do not use this for a real decision.` : NUMBERS;
const round = (n: number) => Math.round(n * 1000) / 1000;

/** Data from AIxLab only. An item the person cannot open fails in loadPanel, with the same words as one that does not exist. */
async function load(deps: Deps, issueKey: string) {
  const { id } = await deps.readIssue(issueKey);
  const panel = await loadPanel(deps, id);
  if (!panel.decision) throw new UserError('This work item has no AIxLab decision yet. Open the AIxLab panel on it to start one.');
  return { ...panel, decision: panel.decision };
}
const option = (d: Decision, id: string) => d.actions.find((a) => a.id === id)!.name;
const explanation = (d: Decision, id: string) => d.hypotheses.find((h) => h.id === id)!.statement;
const needsNumbers = { ready: false as const, missing: 'The team has not entered its estimates yet, so there is no recommendation.' };

export async function getDecision(deps: Deps, issueKey: string) {
  const { issue, decision, analysis, experiments } = await load(deps, issueKey);
  return {
    workItem: issue.key, question: decision.question, objective: decision.objective?.statement ?? null, confirmedByTeam: decision.confirmed,
    options: decision.actions.map((a) => ({ name: a.name, averageScore: round(analysis?.ranking.find((r) => r.actionId === a.id)?.utility ?? NaN) || null })),
    explanations: decision.hypotheses.map((h) => ({ statement: h.statement, probability: analysis ? round(h.prior) : null, basis: h.priorSource })),
    bestOptionToday: analysis ? option(decision, analysis.bestActionId) : null,
    tests: experiments.map((e) => ({ name: e.design.name, status: e.status, jiraWork: e.work.map((w) => w.key), result: describeResult(e) })),
    about: about(experiments),
  };
}
const describeResult = ({ result: r }: Experiment) => r && {
  outcome: r.outcomeId ?? 'inconclusive', madeUpData: r.synthetic, bestOptionBefore: r.choiceBefore, bestOptionAfter: r.choiceAfter,
};

export async function findConsequentialUnknown(deps: Deps, issueKey: string) {
  const { issue, decision, analysis, experiments } = await load(deps, issueKey);
  if (!analysis) return { workItem: issue.key, ...needsNumbers };
  const best = option(decision, analysis.bestActionId);
  const [top] = analysis.unknowns;
  if (!top) return { workItem: issue.key, ready: true, bestOptionToday: best, consequentialUnknown: null, advice: `Act now: ${plain(best)}. No answer to an open question would change the choice.`, about: about(experiments) };
  return {
    workItem: issue.key, ready: true, bestOptionToday: best,
    consequentialUnknown: {
      question: `Is this the real cause: “${plain(explanation(decision, top.hypothesisId))}”?`,
      chanceTheAnswerChangesTheChoice: round(top.changeProbability), pointsGainedByKnowing: round(top.value),
    },
    advice: `A test is worth running only if it costs less than ${round(analysis.perfectInformation)} points.`, about: about(experiments),
  };
}

export async function compareExperiments(deps: Deps, issueKey: string) {
  const { issue, decision, analysis, experiments, advice } = await load(deps, issueKey);
  if (!analysis) return { workItem: issue.key, ...needsNumbers };
  const name = (id: string) => experiments.find((e) => e.id === id)!.design.name;
  return {
    workItem: issue.key, ready: true, bestOptionToday: option(decision, analysis.bestActionId),
    advice: analysis.unknowns.length === 0 || advice?.kind === 'act-now' ? 'Act now. Further experimentation is not worth the cost.'
      : advice?.experimentId ? `Run “${plain(name(advice.experimentId))}” first.` : experiments.some((e) => e.status === 'proposed') ? 'No listed test has estimates yet, so none can be compared.' : 'No test is listed. Add one in the AIxLab panel to compare it.',
    ranked: (advice?.ranked ?? []).map((r) => ({ test: name(r.experimentId), pointsGained: round(r.evsi), cost: round(r.evsi - r.netValue), netPoints: round(r.netValue) })),
    ifRecommendedTestIsRun: (advice?.plan ?? []).map((p) => ({ result: p.outcomeId, probability: round(p.probability), thenChoose: option(decision, p.actionId) })),
    withoutEstimates: experiments.filter((e) => e.status === 'proposed' && !advice?.ranked.some((r) => r.experimentId === e.id)).map((e) => e.design.name),
    about: about(experiments),
  };
}

export interface FindingQuery { explanation: string; population: string; measure: string }

export async function getReusableFinding(deps: Deps, query: FindingQuery) {
  const topic = query.explanation.trim().slice(0, 500);
  if (!topic) throw new UserError('Describe the explanation you want evidence about.');
  const contexts = query.population || query.measure ? [{ population: query.population, metric: query.measure }] : [];
  const matches = await visible(deps, matchTopic(topic, contexts, await allFindings(deps), deps.now()), (m) => m.finding.issueId, 5);
  return {
    findings: matches.map((m) => ({
      summary: describeFinding(m), label: m.reuse.label, reasons: m.reuse.reasons, workItem: m.finding.issueKey, test: m.finding.testName,
      explanation: m.finding.context.mechanism, population: m.finding.context.population, measure: m.finding.context.metric,
      evidence: m.finding.outcome, madeUpData: m.finding.synthetic, observedAt: m.finding.observedAt,
    })),
    about: 'Matched by similar wording, and limited to work items you can open. Labels are rules, not probabilities. Try other words if nothing is found.',
  };
}
