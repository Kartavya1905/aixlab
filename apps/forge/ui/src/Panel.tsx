import { rovo } from '@forge/bridge';
import { useCallback, useEffect, useState } from 'react';
import { call, type ContextData, type PanelData } from './api';
import { ConnectedWork } from './ConnectedWork';
import { DecisionCard } from './DecisionCard';
import { DecisionEditor } from './DecisionEditor';
import { Experiments } from './Experiments';
import { EstimateForm } from './EstimateForm';
import { ForkIllustration } from './Illustration';
import type { Match } from '../../src/engine/finding';
import { EarlierFindings } from './EarlierFindings';
import { LearningCard } from './LearningCard';
import { Tabs } from './Tabs';

const HISTORY_LABELS: Record<string, string> = {
  started: 'Decision started', migrated: 'Moved to the new storage format', 'objective-set': 'Objective saved',
  suggested: 'Rovo made a suggestion', 'suggestion-discarded': 'Suggestion discarded', confirmed: 'Objective, options and explanations confirmed', estimated: 'Team estimates saved',
  'tests-suggested': 'Rovo suggested tests', 'test-added': 'Test added', 'test-estimated': 'Test estimates saved', 'test-removed': 'Test removed',
  'test-approved': 'Test approved', 'work-created': 'Jira work created', 'work-incomplete': 'Some Jira work could not be created', 'result-recorded': 'Result recorded',
  'agent-assigned': 'AIxLab agent assigned', 'agent-message': 'Reply sent to the agent', 'agent-finished': 'Agent finished', 'agent-cancelled': 'Agent stopped',
};
const POLL_MS = 5000;
const POLL_LIMIT = 36; // three minutes

/** Changes whenever the decision or any test does. */
const fingerprint = (d: PanelData) => [d.decision?.version, ...d.experiments.map((e) => e.id + e.version)].join();

type View = 'decision' | 'experiment' | 'learning';

export function Panel() {
  const [data, setData] = useState<PanelData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState<'options' | 'numbers' | null>(null);
  const [manual, setManual] = useState(false);
  const [view, setView] = useState<View>('decision');
  const [waiting, setWaiting] = useState(false);
  const [context, setContext] = useState<ContextData | null>(null);
  const [contextError, setContextError] = useState<string | null>(null);

  const started = !!data?.decision;
  const refresh = useCallback(async () => setData(await call<PanelData>('loadPanel')), []);
  const load = useCallback(() => {
    setError(null);
    refresh().catch((e: Error) => setError(e.message));
  }, [refresh]);
  useEffect(load, [load]);
  // The assigned agent or a teammate may have changed the decision. Look again when the person comes back to the panel.
  useEffect(() => {
    if (!started || editing) return;
    let last = Date.now();
    const again = () => {
      if (Date.now() - last < 10_000) return;
      last = Date.now();
      refresh().catch(() => {}); // the panel still shows the last good state, and any save reports its own problem
    };
    window.addEventListener('focus', again);
    document.documentElement.addEventListener('pointerenter', again);
    return () => { window.removeEventListener('focus', again); document.documentElement.removeEventListener('pointerenter', again); };
  }, [started, editing, refresh]);

  const loadContext = useCallback(() => {
    setContextError(null);
    call<ContextData>('loadContext').then(setContext, (e: Error) => setContextError(e.message));
  }, []);
  useEffect(() => { if (started) loadContext(); }, [started, loadContext]);

  // Earlier results are a bonus: if they cannot be read, the panel works without them.
  const [matches, setMatches] = useState<Match[]>([]);
  const forFindings = data?.decision?.confirmed ? `${data.decision.version}:${data.experiments.length}` : '';
  useEffect(() => {
    if (forFindings) call<Match[]>('loadFindings').then(setMatches, () => setMatches([]));
  }, [forFindings]);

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
      setError('Rovo could not be opened. You can fill this in yourselves.');
    }
  };

  const problem = error && (
    <div className="notice" role="alert">
      <p>{error}</p>
      {!data && <button type="button" onClick={load}>Try again</button>}
    </div>
  );
  if (!data) return <main>{problem ?? <div className="skeleton" role="status" aria-label="Loading AIxLab"><i /><i /><i /></div>}</main>;

  const { decision, analysis, experiments, advice, history } = data;
  const saved = async () => { setEditing(null); setError(null); await refresh(); };
  /** The form is rebuilt with the newer version, so the reason has to be shown outside it. */
  const conflict = async (message: string) => { await refresh(); setError(message); };
  if (!decision) {
    return (
      <main className="first">
        <ForkIllustration />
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
  const connected = <ConnectedWork context={context} error={contextError} onRetry={loadContext} />;
  if (review) {
    const choosing = !decision.confirmed && !decision.proposal && !manual;
    return (
      <main>
        {problem}
        {choosing && (
          <div className="card">
            <p><strong>Set up the decision.</strong> Rovo can read the connected work and suggest options and explanations. You check them before anything is used.</p>
            <div className="actions">
              <button type="button" className="primary" onClick={() => void askRovo('Suggest options and explanations')} disabled={waiting}>{waiting ? 'Waiting for Rovo…' : 'Suggest these with Rovo'}</button>
              <button type="button" onClick={() => setManual(true)}>Fill it in ourselves</button>
            </div>
          </div>
        )}
        {!choosing && <DecisionEditor key={decision.version} decision={decision} context={context} onConflict={conflict} onSaved={saved} onCancel={editing ? () => setEditing(null) : manual && !decision.proposal ? () => setManual(false) : null} />}
        <section><h3>Connected work</h3>{connected}</section>
      </main>
    );
  }
  if (!analysis || editing === 'numbers') {
    return (
      <main>
        {problem}
        <p className="goal">{decision.objective!.statement}</p>
        <EstimateForm key={decision.version} decision={decision} onSaved={saved} onConflict={conflict} onEditOptions={() => setEditing('options')} />
      </main>
    );
  }
  return (
    <main>
      {problem}
      <p className="goal">{decision.objective!.statement}</p>
      <Tabs<View> active={view} onChange={setView} tabs={[
        {
          key: 'decision', label: 'Decision',
          content: (
            <>
              <DecisionCard decision={decision} analysis={analysis} advice={advice} experiments={experiments} onEdit={setEditing} onExperiments={() => setView('experiment')} />
              <details><summary>Connected work</summary>{connected}</details>
              <details>
                <summary>History</summary>
                <ul>{history.map((h) => <li key={h.id}>{HISTORY_LABELS[h.action] ?? h.action}, {new Date(h.at).toLocaleString()}</li>)}</ul>
              </details>
            </>
          ),
        },
        {
          key: 'experiment', label: 'Experiment',
          content: <Experiments decision={decision} analysis={analysis} experiments={experiments} advice={advice} refresh={saved} onConflict={conflict}
            waiting={waiting} askRovo={() => void askRovo('Suggest ways to find out which explanation is right')} onLearned={() => setView('learning')} earlier={matches.length} />,
        },
        { key: 'learning', label: 'Learning', content: <><LearningCard experiments={experiments} /><EarlierFindings matches={matches} /></> },
      ]} />
    </main>
  );
}
