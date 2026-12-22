import { router } from '@forge/bridge';
import { useState, type FormEvent } from 'react';
import type { Experiment } from '../../src/domain/types';
import { plain } from '../../src/domain/text';
import { useSave } from './useSave';

const OUTCOMES = [
  ['yes', 'Yes, we saw it'], ['no', 'No, we did not'], ['inconclusive', 'Inconclusive, we cannot tell'],
] as const;

export const WorkLinks = ({ experiment }: { experiment: Experiment }) => (
  <ul className="evidence">
    {experiment.work.map((w) => <li key={w.key}><button type="button" className="link" onClick={() => void router.open(`/browse/${w.key}`)}>{w.key}</button> {w.role}</li>)}
  </ul>
);

export function RunningTest({ experiment, refresh, onLearned }: { experiment: Experiment; refresh: () => Promise<void>; onLearned: () => void }) {
  const [outcome, setOutcome] = useState('');
  const [note, setNote] = useState('');
  const [synthetic, setSynthetic] = useState(false);
  const { save, busy, error } = useSave('submitResult', async () => { await refresh(); onLearned(); }, refresh);
  const retry = useSave('approveExperiment', refresh, refresh, refresh);
  const target = { experimentId: experiment.id, version: experiment.version };

  if (experiment.status === 'approved') {
    return (
      <section className="card">
        <p className="label">Approved, but some Jira work is missing</p>
        <p className="answer">{experiment.design.name}</p>
        <WorkLinks experiment={experiment} />
        {retry.error && <p className="error" role="alert">{retry.error}</p>}
        <button type="button" className="primary" disabled={retry.busy} onClick={() => void retry.save(target)}>{retry.busy ? 'Creating…' : 'Create the missing work'}</button>
      </section>
    );
  }
  return (
    <section className="card">
      <p className="label">Test running</p>
      <p className="answer">{experiment.design.name}</p>
      <details><summary>Jira work for this test ({experiment.work.length})</summary><WorkLinks experiment={experiment} /></details>
      <form onSubmit={(e: FormEvent) => { e.preventDefault(); void save({ ...target, outcome, note, synthetic }); }}>
        <fieldset>
          <legend>Did you see this: “{plain(experiment.design.yesResult)}”?</legend>
          {OUTCOMES.map(([value, label]) => (
            <label className="choice" key={value}><input type="radio" name="outcome" required value={value} checked={outcome === value} onChange={() => setOutcome(value)} /> {label}</label>
          ))}
        </fieldset>
        <label htmlFor="result-note">What happened? <span className="muted">(optional)</span></label>
        <textarea id="result-note" rows={1} maxLength={2000} value={note} onChange={(e) => setNote(e.target.value)} />
        <label className="choice"><input type="checkbox" checked={synthetic} onChange={(e) => setSynthetic(e.target.checked)} /> This is made-up data for a trial run</label>
        {error && <p className="error" role="alert">{error}</p>}
        <button type="submit" className="primary" disabled={busy}>{busy ? 'Updating the decision…' : 'Record the result'}</button>
      </form>
    </section>
  );
}
