import { rovo } from '@forge/bridge';
import { useCallback, useEffect, useState } from 'react';
import { call, type ContextData, type PanelData } from './api';
import { ConnectedWork } from './ConnectedWork';
import { DecisionCard } from './DecisionCard';
import { DecisionEditor } from './DecisionEditor';
import { Experiments } from './Experiments';
import { EstimateForm } from './EstimateForm';

const HISTORY_LABELS: Record<string, string> = {
  started: 'Decision started', migrated: 'Moved to the new storage format', 'objective-set': 'Objective saved',
  suggested: 'Rovo made a suggestion', confirmed: 'Objective, options and explanations confirmed', estimated: 'Team estimates saved',
  'tests-suggested': 'Rovo suggested tests', 'test-added': 'Test added', 'test-estimated': 'Test estimates saved', 'test-removed': 'Test removed',
};
const POLL_MS = 5000;
const POLL_LIMIT = 36; // three minutes

/** Changes whenever the decision or any test does. */
const fingerprint = (d: PanelData) => [d.decision?.version, ...d.experiments.map((e) => e.id + e.version)].join();

export function Panel() {
  const [data, setData] = useState<PanelData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState<'options' | 'numbers' | null>(null);
  const [waiting, setWaiting] = useState(false);
  const [context, setContext] = useState<ContextData | null>(null);
  const [contextError, setContextError] = useState<string | null>(null);

  const refresh = useCallback(async () => setData(await call<PanelData>('loadPanel')), []);
  const load = useCallback(() => {
    setError(null);
    refresh().catch((e: Error) => setError(e.message));
  }, [refresh]);
  useEffect(load, [load]);

  const started = !!data?.decision;
  const loadContext = useCallback(() => {
    setContextError(null);
    call<ContextData>('loadContext').then(setContext, (e: Error) => setContextError(e.message));
  }, []);
  useEffect(() => { if (started) loadContext(); }, [started, loadContext]);

  // While Rovo works in its own chat, look for its suggestion so the person need not reload the page.
  const signature = data && fingerprint(data);
  useEffect(() => {
    if (!waiting) return;
    let left = POLL_LIMIT;
    const timer = setInterval(() => {
      if (left-- <= 0) return setWaiting(false);
      call<PanelData>('loadPanel').then((next) => {
        if (fingerprint(next) !== signature) { setData(next); setWaiting(false); }
      }, () => {}); // a missed check is harmless; the next one tries again
    }, POLL_MS);
    return () => clearInterval(timer);
  }, [waiting, signature]);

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

  const askRovo = async (request: string) => {
    setError(null);
    try {
      await rovo.open({ type: 'forge', agentKey: 'aixlab-agent', agentName: 'AIxLab', prompt: `${request} for ${data!.issue.key}` });
      setWaiting(true);
    } catch {
      setError('Rovo could not be opened. You can fill this in yourself.');
    }
  };

  const problem = error && (
    <div className="notice" role="alert">
      <p>{error}</p>
      {!data && <button type="button" onClick={load}>Try again</button>}
    </div>
  );
  if (!data) return <main>{problem ?? <p className="muted" role="status">Loading AIxLab…</p>}</main>;

  const { decision, analysis, experiments, advice, history } = data;
  const saved = async () => { setEditing(null); await refresh(); };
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

  const review = !decision.confirmed || !!decision.proposal || editing === 'options';
  return (
    <main>
      <h2>{decision.question}</h2>
      {problem}
      {review ? (
        <>
          {!decision.proposal && !editing && (
            <p>
              <button type="button" onClick={() => void askRovo('Suggest options and explanations')} disabled={waiting}>{waiting ? 'Waiting for Rovo…' : 'Suggest these with Rovo'}</button>
              <span className="muted"> or fill them in yourself.</span>
            </p>
          )}
          <DecisionEditor key={decision.version} decision={decision} context={context} onConflict={refresh}
            onSaved={saved} />
        </>
      ) : analysis && editing !== 'numbers' ? (
        <>
          <DecisionCard decision={decision} analysis={analysis} onEdit={setEditing} />
          <Experiments decision={decision} analysis={analysis} experiments={experiments} advice={advice} refresh={refresh}
            waiting={waiting} askRovo={() => void askRovo('Suggest ways to find out which explanation is right')} />
        </>
      ) : (
        <EstimateForm key={decision.version} decision={decision} onSaved={saved} onConflict={refresh} onEditOptions={() => setEditing('options')} />
      )}
      <section>
        <h3>Connected work</h3>
        <ConnectedWork context={context} error={contextError} onRetry={loadContext} />
      </section>
      <details>
        <summary>History</summary>
        <ul>{history.map((h) => <li key={h.id}>{HISTORY_LABELS[h.action] ?? h.action}, {new Date(h.at).toLocaleString()}</li>)}</ul>
      </details>
    </main>
  );
}
