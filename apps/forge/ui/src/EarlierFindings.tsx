import { router } from '@forge/bridge';
import { plain } from '../../src/domain/text';
import type { Match } from '../../src/engine/finding';

const EVIDENCE = { supported: 'Evidence for', contradicted: 'Evidence against', inconclusive: 'No clear evidence about' } as const;

export function EarlierFindings({ matches }: { matches: Match[] }) {
  if (matches.length === 0) return null;
  return (
    <section>
      <h3>Learned elsewhere</h3>
      <p className="muted">Earlier tests about similar explanations. Check these before running a new one.</p>
      <ul className="evidence">
        {matches.map(({ finding: f, reuse }) => (
          <li className="test" key={f.id}>
            <p><span className={reuse.label === 'Likely reusable' ? 'lozenge' : 'lozenge neutral'}>{reuse.label}</span> {f.synthetic && <span className="lozenge neutral">Made-up data</span>}</p>
            <p>{EVIDENCE[f.outcome]}: “{plain(f.context.mechanism)}”</p>
            <p className="muted">{reuse.reasons.map(plain).join('. ')}.</p>
            <p className="muted">From “{f.testName}” in <button type="button" className="link" onClick={() => void router.open(`/browse/${f.issueKey}`)}>{f.issueKey}</button></p>
          </li>
        ))}
      </ul>
    </section>
  );
}
