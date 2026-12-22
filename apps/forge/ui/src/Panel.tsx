import { invoke, router } from '@forge/bridge';
import { useCallback, useEffect, useState } from 'react';
import type { Decision } from '../../src/domain/types';

type Reply<T> = { ok: true; data: T } | { ok: false; error: string };
interface PanelData { issue: { key: string; summary: string }; decision: Decision | null }
interface Unavailable { source: string; reason: string }

async function call<T>(name: string): Promise<T> {
  const reply = (await invoke(name)) as Reply<T>;
  if (!reply.ok) throw new Error(reply.error);
  return reply.data;
}

export function Panel() {
  const [data, setData] = useState<PanelData | null>(null);
  const [unavailable, setUnavailable] = useState<Unavailable[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    setError(null);
    call<PanelData>('loadPanel').then(setData, (e: Error) => setError(e.message));
  }, []);
  useEffect(load, [load]);

  const start = async () => {
    setBusy(true);
    setError(null);
    try {
      const result = await call<{ decision: Decision; unavailable: Unavailable[] }>('startDecision');
      setUnavailable(result.unavailable);
      setData((d) => d && { ...d, decision: result.decision });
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

  const { decision } = data;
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
      <section>
        <h3>Connected work</h3>
        {decision.evidence.length === 0
          ? <p className="muted">No linked work found. Link related work items to give AIxLab something to reason from.</p>
          : (
            <ul>
              {decision.evidence.map((e) => (
                <li key={e.id}><button type="button" className="link" onClick={() => void router.open(e.url)}>{e.title}</button></li>
              ))}
            </ul>
          )}
        {unavailable.map((u) => <p key={u.source} className="muted">Could not read {u.source}: {u.reason}</p>)}
      </section>
      <p className="muted">Draft saved. No recommendation yet: the objective and possible actions have not been confirmed.</p>
    </main>
  );
}
