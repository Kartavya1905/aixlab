import { invoke, router } from '@forge/bridge';
import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import type { Evidence, SourceStatus } from '../../src/context/types';
import type { Decision } from '../../src/domain/types';

type Reply<T> = { ok: true; data: T } | { ok: false; error: string; conflict?: boolean };
interface PanelData { issue: { key: string; summary: string }; decision: Decision | null; history: HistoryItem[] }
interface HistoryItem { id: string; action: string; at: string }

class ReplyError extends Error {
  constructor(message: string, readonly conflict: boolean) { super(message); }
}

async function call<T>(name: string, payload?: Record<string, unknown>): Promise<T> {
  const reply = (await invoke(name, payload)) as Reply<T>;
  if (!reply.ok) throw new ReplyError(reply.error, reply.conflict === true);
  return reply.data;
}

const HISTORY_LABELS: Record<string, string> = {
  started: 'Decision started', migrated: 'Moved to the new storage format', 'objective-set': 'Objective saved',
};

function ObjectiveForm({ decision, onSaved, onConflict }: { decision: Decision; onSaved: () => Promise<void>; onConflict: () => Promise<void> }) {
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  // One id per intended save: retrying after a lost reply cannot apply it twice.
  const requestId = useRef(crypto.randomUUID());

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const statement = String(new FormData(event.currentTarget).get('statement') ?? '');
    setBusy(true);
    setError(null);
    try {
      await call('setObjective', { requestId: requestId.current, version: decision.version, statement, utilityUnit: 'points' });
      requestId.current = crypto.randomUUID();
      await onSaved();
    } catch (e) {
      setError((e as Error).message);
      if (e instanceof ReplyError && e.conflict) {
        requestId.current = crypto.randomUUID();
        await onConflict();
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit}>
      <label htmlFor="objective">What are you trying to achieve?</label>
      <input id="objective" name="statement" required maxLength={500} autoComplete="off" key={decision.version}
        defaultValue={decision.objective?.statement ?? ''} placeholder="For example: raise activation before launch" />
      {error && <p className="error" role="alert">{error}</p>}
      <button type="submit" disabled={busy}>{busy ? 'Saving…' : 'Save objective'}</button>
    </form>
  );
}

const SOURCE_NAMES = { jira: 'Jira', confluence: 'Confluence', graph: 'Teamwork Graph' } as const;

function ConnectedWork() {
  const [context, setContext] = useState<{ evidence: Evidence[]; status: SourceStatus[] } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const load = useCallback(() => {
    setError(null);
    call<{ evidence: Evidence[]; status: SourceStatus[] }>('loadContext').then(setContext, (e: Error) => setError(e.message));
  }, []);
  useEffect(load, [load]);

  if (error) return <p className="error" role="alert">{error} <button type="button" className="link" onClick={load}>Try again</button></p>;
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

export function Panel() {
  const [data, setData] = useState<PanelData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    setError(null);
    call<PanelData>('loadPanel').then(setData, (e: Error) => setError(e.message));
  }, []);
  useEffect(load, [load]);

  const refresh = async () => setData(await call<PanelData>('loadPanel'));

  const start = async () => {
    setBusy(true);
    setError(null);
    try {
      await call('startDecision');
      await refresh();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const problem = error && (
    <div className="notice" role="alert">
      <p>{error}</p>
      {!data && <button type="button" onClick={load}>Try again</button>}
    </div>
  );
  if (!data) return <main>{problem ?? <p className="muted" role="status">Loading AIxLab…</p>}</main>;

  const { decision, history } = data;
  if (!decision) {
    return (
      <main>
        <h2>What should the team decide?</h2>
        <p>AIxLab finds the one unanswered question that could change this decision, and tells you if it is worth testing.</p>
        {problem}
        <button type="button" className="primary" onClick={start} disabled={busy}>
          {busy ? 'Reading this work item…' : 'Help us decide what to do next'}
        </button>
      </main>
    );
  }

  return (
    <main>
      <p className="label">Decision draft</p>
      <h2>{decision.question}</h2>
      {problem}
      <ObjectiveForm decision={decision} onSaved={refresh} onConflict={refresh} />
      <section>
        <h3>Connected work</h3>
        <ConnectedWork />
      </section>
      <p className="muted">No recommendation yet: the objective and possible actions have not been confirmed.</p>
      <details>
        <summary>History</summary>
        <ul>
          {history.map((h) => <li key={h.id}>{HISTORY_LABELS[h.action] ?? h.action}, {new Date(h.at).toLocaleString()}</li>)}
        </ul>
      </details>
    </main>
  );
}
