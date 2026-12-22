// Finding engine: decides whether earlier learning may be reused. Labels only, no invented percentages.
import type { Applicability, Finding } from '../domain/types';

export type ReuseLabel = 'Likely reusable' | 'Needs lightweight validation' | 'Insufficient evidence';

const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();
const YEAR_MS = 365 * 24 * 3600 * 1000;

export function assessReuse(finding: Finding, target: Applicability, now: Date): { label: ReuseLabel; reasons: string[] } {
  if (finding.outcome === 'inconclusive') return { label: 'Insufficient evidence', reasons: ['The original result was inconclusive'] };
  if (!same(finding.context.mechanism, target.mechanism)) {
    return { label: 'Insufficient evidence', reasons: ['It tested a different mechanism'] };
  }
  const reasons: string[] = [];
  if (!same(finding.context.population, target.population)) reasons.push('Different population');
  if (!same(finding.context.metric, target.metric)) reasons.push('Different measurement');
  const age = now.getTime() - Date.parse(finding.observedAt);
  if (!(age <= YEAR_MS)) reasons.push('Older than a year, or undated');
  return reasons.length
    ? { label: 'Needs lightweight validation', reasons }
    : { label: 'Likely reusable', reasons: ['Same population, mechanism and measurement'] };
}
