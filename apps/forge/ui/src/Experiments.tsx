import { useState, type FormEvent } from 'react';
import type { Decision, Experiment, ExperimentDesign } from '../../src/domain/types';
import type { Analysis } from '../../src/engine/analysis';
import { basisOf, CAUSAL_LIMITS, type Advice } from '../../src/engine/experiment';
import { percent, points } from './format';
import { plain } from '../../src/domain/text';
import { RunningTest } from './RunningTest';
import { useSave } from './useSave';

const KIND_LABELS: Record<ExperimentDesign['kind'], string> = {
  controlled: 'Controlled test', interview: 'Interviews', messaging: 'Messaging test', operational: 'Change how we work', observational: 'Study existing data',
};
interface Common { decision: Decision; refresh: () => Promise<void>; onConflict: (message: string) => Promise<void> }

function EstimateTest({ decision, experiment, refresh, onConflict, onDone }: Common & { experiment: Experiment; onDone: () => void }) {
  const known = experiment.estimate?.basis === basisOf(decision) ? experiment.estimate : null;
  const start = (n: number | undefined) => (n === undefined ? '' : String(Number(n.toFixed(1))));
  const [chance, setChance] = useState<Record<string, string>>(() => Object.fromEntries(decision.hypotheses.map((h) => {
    const p = known?.chanceOfYes[h.id];
    return [h.id, start(p === undefined ? undefined : p * 100)];
  })));
  const [costs, setCosts] = useState({ cost: start(known?.cost), delayCost: start(known?.delayCost), downside: start(known?.downside) });
  const { save, busy, error } = useSave('estimateExperiment', async () => { await refresh(); onDone(); }, onConflict);
  const submit = (event: FormEvent) => {
    event.preventDefault();
    void save({
      experimentId: experiment.id, version: experiment.version, chanceOfYes: Object.fromEntries(Object.entries(chance).map(([k, v]) => [k, Number(v)])),
      cost: Number(costs.cost), delayCost: Number(costs.delayCost), downside: Number(costs.downside),
    });
  };
  const costField = (key: keyof typeof costs, label: string) => (
    <div className="percent">
      <label htmlFor={`${key}-${experiment.id}`}>{label}</label>
      <span><input id={`${key}-${experiment.id}`} type="number" required min={0} max={100} step="any" value={costs[key]} onChange={(e) => setCosts({ ...costs, [key]: e.target.value })} /> points</span>
    </div>
  );
  return (
    <form onSubmit={submit}>
      <fieldset>
        <legend>How often would you see “{plain(experiment.design.yesResult)}”?</legend>
        {decision.hypotheses.map((h) => (
          <div className="percent" key={h.id}>
            <label htmlFor={`chance-${experiment.id}-${h.id}`}>if this is true: {h.statement}</label>
            <span><input id={`chance-${experiment.id}-${h.id}`} type="number" required min={0} max={100} step="any" value={chance[h.id]}
              onChange={(e) => setChance({ ...chance, [h.id]: e.target.value })} /> %</span>
          </div>
        ))}
        <p className="muted">10 means rarely, 50 half the time, 90 almost always. The further apart these are, the more the test can tell you.</p>
      </fieldset>
      <fieldset>
        <legend>What would the test cost you?</legend>
        <p className="muted">Use the same points as your scores. Enter 5 if it is worth giving up 5 points of result.</p>
        {costField('cost', 'Time and money')}
        {costField('delayCost', 'Waiting for the answer')}
        {costField('downside', 'Harm if it goes badly')}
      </fieldset>
      {error && <p className="error" role="alert">{error}</p>}
      <div className="actions">
        <button type="submit" className="primary" disabled={busy}>{busy ? 'Comparing…' : 'Compare'}</button>
        <button type="button" onClick={onDone}>Cancel</button>
      </div>
    </form>
  );
}

function AddTest({ refresh, onDone }: { refresh: () => Promise<void>; onDone: () => void }) {
  const [design, setDesign] = useState<ExperimentDesign>({ kind: 'interview', name: '', method: '', audience: '', measure: '', yesResult: '' });
  const { save, busy, error } = useSave('addExperiment', async () => { await refresh(); onDone(); }, refresh);
  const field = (key: Exclude<keyof ExperimentDesign, 'kind'>, label: string) => (
    <>
      <label htmlFor={`new-${key}`}>{label}</label>
      <textarea rows={1} id={`new-${key}`} required maxLength={200} value={design[key]} onChange={(e) => setDesign({ ...design, [key]: e.target.value.replace(/\s*\n\s*/g, ' ') })} />
    </>
  );
  return (
    <form onSubmit={(e) => { e.preventDefault(); void save({ design }); }}>
      <label htmlFor="new-kind">Kind of test</label>
      <select id="new-kind" value={design.kind} onChange={(e) => setDesign({ ...design, kind: e.target.value as ExperimentDesign['kind'] })}>
        {Object.entries(KIND_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
      </select>
      <p className="muted">{CAUSAL_LIMITS[design.kind]}</p>
      {field('name', 'Short name')}
      {field('method', 'What will you do?')}
      {field('audience', 'Who takes part?')}
      {field('measure', 'What will you count?')}
      {field('yesResult', 'Which result would count as “yes”?')}
      {error && <p className="error" role="alert">{error}</p>}
      <div className="actions">
        <button type="submit" className="primary" disabled={busy}>{busy ? 'Adding…' : 'Add test'}</button>
        <button type="button" onClick={onDone}>Cancel</button>
      </div>
    </form>
  );
}

function TestRow({ decision, experiment, value, best, refresh, onConflict }: Common & { experiment: Experiment; value: Advice['ranked'][number] | undefined; best: boolean }) {
  const [open, setOpen] = useState(false);
  const remove = useSave('removeExperiment', refresh, refresh);
  const approve = useSave('approveExperiment', refresh, refresh, refresh); // part of the Jira work may exist even after a failure
  const target = { experimentId: experiment.id, version: experiment.version };
  const d = experiment.design;
  return (
    <li className="test">
      <strong>{d.name}</strong> {best && <span className="lozenge">Recommended</span>}
      <span className="muted sub">{KIND_LABELS[d.kind]}{experiment.suggestedBy === 'rovo' ? ', suggested by Rovo' : ''}</span>
      <p>{d.method}</p>
      <details>
        <summary>Details</summary>
        <p>Who: {d.audience}</p>
        <p>What to count: {d.measure}</p>
        <p>Counts as “yes”: {d.yesResult}</p>
        <p className="muted">{CAUSAL_LIMITS[d.kind]}</p>
      </details>
      {value && (
        <p>{value.netValue > 0
          ? `Worth ${points(value.netValue)} after its costs${best ? ', the best of the tests you estimated' : ''}.`
          : `Not worth it: it would add ${points(value.evsi)} but cost ${points(value.evsi - value.netValue)}.`}</p>
      )}
      {!value && !open && <p className="muted">Needs your estimates before it can be compared.</p>}
      {(remove.error ?? approve.error) && <p className="error" role="alert">{remove.error ?? approve.error}</p>}
      {best && !open && <p className="muted">Approving creates one Jira work item for the test and one for each step.</p>}
      {open
        ? <EstimateTest key={experiment.version} decision={decision} experiment={experiment} refresh={refresh} onConflict={onConflict} onDone={() => setOpen(false)} />
        : (
          <div className="actions">
            {best && <button type="button" className="primary" disabled={approve.busy} onClick={() => void approve.save(target)}>{approve.busy ? 'Creating Jira work…' : 'Approve this test'}</button>}
            <button type="button" onClick={() => setOpen(true)}>{value ? 'Change estimates' : 'Add estimates'}</button>
            <button type="button" disabled={remove.busy} onClick={() => void remove.save(target)}>Remove</button>
          </div>
        )}
    </li>
  );
}

export function Experiments({ decision, analysis, experiments, advice, refresh, onConflict, waiting, askRovo, onLearned, earlier }: Common & {
  analysis: Analysis; experiments: Experiment[]; advice: Advice | null; waiting: boolean; askRovo: () => void; onLearned: () => void; earlier: number;
}) {
  const [adding, setAdding] = useState(false);
  const active = experiments.find((e) => e.status === 'approved' || e.status === 'running');
  if (active) return <RunningTest key={active.id} experiment={active} refresh={refresh} onLearned={onLearned} />;
  if (analysis.unknowns.length === 0) return <p>No test is needed. Whatever the answer, your best choice stays the same.</p>;
  // Most valuable first, then the ones still waiting for estimates.
  const rank = new Map(advice?.ranked.map((r, i) => [r.experimentId, i]));
  const open = experiments.filter((e) => e.status === 'proposed');
  const ordered = open.sort((a, b) => (rank.get(a.id) ?? 99) - (rank.get(b.id) ?? 99));
  return (
    <section>
      <h3>Ways to find out</h3>
      {earlier > 0 && <p>Something similar was tested before. <button type="button" className="link" onClick={onLearned}>See what was learned</button></p>}
      <p className="muted">{open.length === 0 ? 'No tests yet. Small, cheap ones are often enough.' : 'Add your estimates to see which test is worth running, or if none is.'}</p>
      <ul className="evidence">
        {ordered.map((e) => <TestRow key={e.id} decision={decision} experiment={e} refresh={refresh} onConflict={onConflict} best={e.id === advice?.experimentId} value={advice?.ranked.find((r) => r.experimentId === e.id)} />)}
      </ul>
      {adding ? <AddTest refresh={refresh} onDone={() => setAdding(false)} /> : (
        <div className="actions">
          <button type="button" className={open.length ? undefined : 'primary'} onClick={askRovo} disabled={waiting}>{waiting ? 'Waiting for Rovo…' : 'Suggest tests with Rovo'}</button>
          <button type="button" onClick={() => setAdding(true)}>Add your own</button>
        </div>
      )}
    </section>
  );
}
