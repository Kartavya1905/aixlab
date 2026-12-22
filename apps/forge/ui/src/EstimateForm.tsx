import { useState, type FormEvent } from 'react';
import type { Decision } from '../../src/domain/types';
import { useSave } from './useSave';

type Text = Record<string, string>;

/** Whole percentages that add up to exactly 100, for example 34, 33, 33. */
function startingPercents(d: Decision): Text {
  const whole = d.hypotheses.map((h) => Math.floor(h.prior * 100 + 1e-6));
  let left = 100 - whole.reduce((a, b) => a + b, 0);
  return Object.fromEntries(d.hypotheses.map((h, i) => [h.id, String(whole[i]! + (left-- > 0 ? 1 : 0))]));
}

export function EstimateForm({ decision, onSaved, onConflict, onEditOptions }: {
  decision: Decision; onSaved: () => Promise<void>; onConflict: () => Promise<void>; onEditOptions: () => void;
}) {
  const [priors, setPriors] = useState<Text>(() => startingPercents(decision));
  const [scores, setScores] = useState<Record<string, Text>>(() => Object.fromEntries(decision.actions.map((a) =>
    [a.id, Object.fromEntries(decision.hypotheses.map((h) => [h.id, a.utility[h.id]?.toString() ?? '']))])));
  const { save, busy, error, setError } = useSave('setEstimates', onSaved, onConflict);
  const total = Object.values(priors).reduce((sum, p) => sum + Number(p), 0);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (Math.abs(total - 100) >= 0.5) return setError(`The percentages add up to ${total}. They need to add up to 100.`);
    const numbers = (t: Text) => Object.fromEntries(Object.entries(t).map(([k, v]) => [k, Number(v)]));
    void save({
      version: decision.version, priors: numbers(priors),
      utilities: Object.fromEntries(Object.entries(scores).map(([a, t]) => [a, numbers(t)])),
    });
  };

  return (
    <form onSubmit={submit}>
      <fieldset>
        <legend>How likely is each explanation?</legend>
        <p className="muted">Your team's best guess. Leave them equal if you do not know.</p>
        {decision.hypotheses.map((h) => (
          <div className="percent" key={h.id}>
            <label htmlFor={`prior-${h.id}`}>{h.statement}</label>
            <span><input id={`prior-${h.id}`} type="number" required min={0} max={100} step="any" value={priors[h.id]}
              onChange={(e) => setPriors({ ...priors, [h.id]: e.target.value })} /> %</span>
          </div>
        ))}
      </fieldset>
      <fieldset>
        <legend>How well would each option work?</legend>
        <p className="muted">Score 0 (no use) to 100 (the best result you can imagine), including the effort it takes.</p>
        <datalist id="scores"><option value="0" label="No use" /><option value="25" label="A little" /><option value="50" label="Half way" /><option value="75" label="Well" /><option value="100" label="The best result" /></datalist>
        <div className="table"><table>
          <thead><tr><th scope="col">Option</th>{decision.hypotheses.map((h) => <th scope="col" key={h.id}>If true: {h.statement}</th>)}</tr></thead>
          <tbody>
            {decision.actions.map((a) => (
              <tr key={a.id}>
                <th scope="row">{a.name}</th>
                {decision.hypotheses.map((h) => (
                  <td key={h.id}><input type="number" required min={0} max={100} step="any" list="scores" aria-label={`${a.name}, if: ${h.statement}`} value={scores[a.id]![h.id]}
                    onChange={(e) => setScores({ ...scores, [a.id]: { ...scores[a.id], [h.id]: e.target.value } })} /></td>
                ))}
              </tr>
            ))}
          </tbody>
        </table></div>
      </fieldset>
      {error && <p className="error" role="alert">{error}</p>}
      <div className="actions">
        <button type="submit" className="primary" disabled={busy}>{busy ? 'Working it out…' : 'Show what matters'}</button>
        <button type="button" onClick={onEditOptions}>Edit options</button>
      </div>
    </form>
  );
}
