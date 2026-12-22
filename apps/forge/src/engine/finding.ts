// Finding engine: decides whether earlier learning may be reused. Labels only, no invented percentages.
import type { Decision, Experiment, Finding } from '../domain/types';
import { plain } from '../domain/text';
import { rankByOverlap, keywords, wordsOf } from '../context/keywords';

export type ReuseLabel = 'Likely reusable' | 'Needs lightweight validation' | 'Insufficient evidence';
export interface Reuse { label: ReuseLabel; reasons: string[] }
/** The explanation being considered now, and who and what the tests listed for it would look at. */
export interface Target { mechanism: string; contexts: { population: string; metric: string }[] }

const SMALL = new Set(['a', 'an', 'the', 'of', 'to', 'in', 'on', 'for', 'and', 'or', 'is', 'are', 'who', 'that', 'our']);
/** Same words in any order. Deliberately strict: "new users" and "enterprise users" must never count as the same group. */
const same = (a: string, b: string) => {
  const key = (t: string) => [...new Set(wordsOf(t).filter((w) => !SMALL.has(w)))].sort().join(' ');
  return key(a) === key(b);
};
const YEAR_MS = 365 * 24 * 3600 * 1000;
/** Tests that compare similar groups at the same time. Others can mislead when reused elsewhere. */
const COMPARES_GROUPS = new Set(['controlled', 'messaging']);

export function assessReuse(finding: Finding, target: Target, now: Date, others: Finding[] = []): Reuse {
  if (finding.outcome === 'inconclusive') return { label: 'Insufficient evidence', reasons: ['The original test was inconclusive'] };
  const { population, mechanism, metric } = finding.context;
  const reasons: string[] = [];
  if (!same(mechanism, target.mechanism)) reasons.push('The explanation is worded differently. Check that it means the same');
  if (!target.contexts.some((c) => same(c.population, population))) reasons.push(`It was tested with: ${population}`);
  if (!target.contexts.some((c) => same(c.metric, metric))) reasons.push(`It measured: ${metric}`);
  if (!COMPARES_GROUPS.has(finding.kind)) reasons.push('It did not compare two similar groups');
  if (!(now.getTime() - Date.parse(finding.observedAt) <= YEAR_MS)) reasons.push('It is more than a year old');
  if (others.some((o) => o.id !== finding.id && o.outcome !== 'inconclusive' && o.outcome !== finding.outcome && same(o.context.mechanism, mechanism))) reasons.push('Another test found the opposite');
  return reasons.length ? { label: 'Needs lightweight validation', reasons } : { label: 'Likely reusable', reasons: ['Same explanation, group and measure, in a recent test that compared groups'] };
}

/** One sentence for the agent and AI tools. */
export function describeFinding({ finding: f, reuse }: Omit<Match, 'hypothesisId'>): string {
  const evidence = { supported: 'evidence for', contradicted: 'evidence against', inconclusive: 'no clear evidence about' }[f.outcome];
  return `${reuse.label}${f.synthetic ? ' (made-up data)' : ''}: “${plain(f.testName)}” in ${f.issueKey} gave ${evidence} “${plain(f.context.mechanism)}”.`;
}

export interface Match { finding: Finding; hypothesisId: string; reuse: Reuse }
const ORDER: ReuseLabel[] = ['Likely reusable', 'Needs lightweight validation', 'Insufficient evidence'];

/** Findings about one explanation, described in someone's own words. */
export function matchTopic(mechanism: string, contexts: Target['contexts'], findings: Finding[], now: Date): Omit<Match, 'hypothesisId'>[] {
  return rankByOverlap(findings, (f) => f.context.mechanism, keywords(mechanism, 20), 10)
    .map((finding) => ({ finding, reuse: assessReuse(finding, { mechanism, contexts }, now, findings) }))
    .sort((a, b) => ORDER.indexOf(a.reuse.label) - ORDER.indexOf(b.reuse.label));
}

/** Findings from other decisions that share wording with this decision's explanations, most reusable first. */
export function matchFindings(decision: Decision, experiments: Experiment[], findings: Finding[], now: Date): Match[] {
  const contexts = experiments.map((e) => ({ population: e.design.audience, metric: e.design.measure }));
  const elsewhere = findings.filter((f) => f.decisionId !== decision.id);
  const matches = new Map<string, Match>();
  for (const h of decision.hypotheses) {
    for (const finding of rankByOverlap(elsewhere, (f) => f.context.mechanism, keywords(`${h.statement} ${h.prediction}`, 20), 10)) {
      const reuse = assessReuse(finding, { mechanism: h.statement, contexts }, now, elsewhere);
      const known = matches.get(finding.id);
      if (!known || ORDER.indexOf(reuse.label) < ORDER.indexOf(known.reuse.label)) matches.set(finding.id, { finding, hypothesisId: h.id, reuse });
    }
  }
  return [...matches.values()].sort((a, b) => ORDER.indexOf(a.reuse.label) - ORDER.indexOf(b.reuse.label) || b.finding.observedAt.localeCompare(a.finding.observedAt));
}
