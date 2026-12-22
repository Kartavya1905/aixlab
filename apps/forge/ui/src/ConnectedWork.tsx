import { router } from '@forge/bridge';
import type { ContextData } from './api';

const SOURCE_NAMES = { jira: 'Jira', confluence: 'Confluence', graph: 'Teamwork Graph' } as const;

export function ConnectedWork({ context, error, onRetry }: { context: ContextData | null; error: string | null; onRetry: () => void }) {
  if (error) return <p className="error" role="alert">{error} <button type="button" className="link" onClick={onRetry}>Try again</button></p>;
  if (!context) return <p className="muted" role="status">Looking through Jira, Confluence and Teamwork Graph…</p>;
  const problems = context.status.filter((s) => s.problem);
  const quiet = context.status.filter((s) => !s.problem && s.count === 0);
  return (
    <>
      {context.evidence.length === 0
        ? <p className="muted">Nothing related found. Linking a work item or page gives AIxLab something to reason from.</p>
        : (
          <ul className="evidence">
            {context.evidence.map((e) => (
              <li key={e.id}>
                <button type="button" className="link" onClick={() => void router.open(e.url)}>{e.title}</button>
                <span className="muted">{e.provenance.map((p) => `${p.label} (${SOURCE_NAMES[p.source]})`).join(', ')}</span>
              </li>
            ))}
          </ul>
        )}
      {quiet.length > 0 && <p className="muted">Nothing found in {quiet.map((s) => SOURCE_NAMES[s.source]).join(' or ')}.</p>}
      {problems.map((s) => <p key={s.source} className="muted">{SOURCE_NAMES[s.source]}: {s.problem}.</p>)}
    </>
  );
}
