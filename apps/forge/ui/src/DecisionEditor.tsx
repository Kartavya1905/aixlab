import { useState, type FormEvent } from 'react';
import type { Decision, Proposal } from '../../src/domain/types';
import type { ContextData } from './api';
import { useSave } from './useSave';

type Explanation = Proposal['hypotheses'][number];
const blank = (): Explanation => ({ statement: '', prediction: '', observable: '', assumptions: [], supporting: [], conflicting: [] });
const replace = <T,>(list: T[], at: number, value: T) => list.map((x, i) => (i === at ? value : x));

function initial(d: Decision): Proposal {
  if (d.proposal) return d.proposal;
  return {
    objective: d.objective?.statement ?? '',
    actions: d.actions.length ? d.actions.map((a) => a.name) : ['', ''],
    hypotheses: d.hypotheses.length
      ? d.hypotheses.map(({ statement, prediction, observable, assumptions, supporting, conflicting }) => ({ statement, prediction, observable, assumptions, supporting, conflicting }))
      : [blank(), blank()],
  };
}

function Cited({ label, ids, context }: { label: string; ids: string[]; context: ContextData | null }) {
  if (ids.length === 0) return null;
  // Someone without access to a cited item learns only that it exists.
  const titles = ids.map((id) => context?.evidence.find((e) => e.id === id)?.title ?? (context ? 'An item you cannot open' : '…'));
  return <p className="muted">{label}: {titles.join('; ')}</p>;
}

/** Fields hold one line of text; they are textareas only so that long text wraps and stays readable. */
const oneLine = (value: string) => value.replace(/\s*\n\s*/g, ' ');

export function DecisionEditor({ decision, context, onSaved, onConflict, onCancel }: {
  decision: Decision; context: ContextData | null; onSaved: () => Promise<void>; onConflict: (message: string) => Promise<void>; onCancel: (() => void) | null;
}) {
  const [draft, setDraft] = useState(() => initial(decision));
  const { save, busy, error } = useSave('confirmDecision', onSaved, onConflict);
  const discard = useSave('discardProposal', onSaved, onConflict);
  const setExplanation = (i: number, change: Partial<Explanation>) =>
    setDraft((d) => ({ ...d, hypotheses: replace(d.hypotheses, i, { ...d.hypotheses[i]!, ...change }) }));

  const submit = (event: FormEvent) => {
    event.preventDefault();
    void save({ version: decision.version, ...draft });
  };

  return (
    <form onSubmit={submit}>
      {decision.proposal && <p className="suggestion">Suggested by Rovo from the connected work. Change anything that is wrong; nothing is used until you confirm.</p>}

      <label htmlFor="objective">What are you trying to achieve?</label>
      <textarea rows={1} id="objective" required maxLength={500} autoComplete="off" value={draft.objective}
        placeholder="For example: raise activation before launch" onChange={(e) => setDraft({ ...draft, objective: oneLine(e.target.value) })} />

      <fieldset>
        <legend>What could you do?</legend>
        {draft.actions.map((name, i) => (
          <div className="row" key={i}>
            <textarea rows={1} aria-label={`Option ${i + 1}`} required maxLength={200} value={name} placeholder={`Option ${i + 1}`}
              onChange={(e) => setDraft({ ...draft, actions: replace(draft.actions, i, oneLine(e.target.value)) })} />
            {draft.actions.length > 2 && (
              <button type="button" aria-label={`Remove option ${i + 1}`} onClick={() => setDraft({ ...draft, actions: draft.actions.filter((_, j) => j !== i) })}>Remove</button>
            )}
          </div>
        ))}
        {draft.actions.length < 5 && <button type="button" className="link" onClick={() => setDraft({ ...draft, actions: [...draft.actions, ''] })}>Add an option</button>}
      </fieldset>

      <fieldset>
        <legend>What might explain the problem?</legend>
        {draft.hypotheses.map((h, i) => (
          <div className="explanation" key={i}>
            <div className="row">
              <textarea rows={1} aria-label={`Explanation ${i + 1}`} required maxLength={500} value={h.statement} placeholder={`Explanation ${i + 1}`}
                onChange={(e) => setExplanation(i, { statement: oneLine(e.target.value) })} />
              {draft.hypotheses.length > 2 && (
                <button type="button" aria-label={`Remove explanation ${i + 1}`} onClick={() => setDraft({ ...draft, hypotheses: draft.hypotheses.filter((_, j) => j !== i) })}>Remove</button>
              )}
            </div>
            <label className="small" htmlFor={`prediction-${i}`}>If this is true, you would see</label>
            <textarea rows={1} id={`prediction-${i}`} required maxLength={500} value={h.prediction} onChange={(e) => setExplanation(i, { prediction: oneLine(e.target.value) })} />
            {h.observable && <p className="muted">How to check: {h.observable}</p>}
            {h.assumptions.length > 0 && <p className="muted">Assumes: {h.assumptions.join('; ')}</p>}
            <Cited label="Evidence for" ids={h.supporting} context={context} />
            <Cited label="Evidence against" ids={h.conflicting} context={context} />
            {h.supporting.length + h.conflicting.length === 0 && <p className="muted">No evidence yet.</p>}
          </div>
        ))}
        {draft.hypotheses.length < 5 && <button type="button" className="link" onClick={() => setDraft({ ...draft, hypotheses: [...draft.hypotheses, blank()] })}>Add an explanation</button>}
      </fieldset>

      {(error ?? discard.error) && <p className="error" role="alert">{error ?? discard.error}</p>}
      <div className="actions">
        <button type="submit" className="primary" disabled={busy}>{busy ? 'Saving…' : 'Confirm these'}</button>
        {decision.proposal && <button type="button" disabled={discard.busy} onClick={() => void discard.save({ version: decision.version })}>{discard.busy ? 'Discarding…' : 'Discard suggestion'}</button>}
        {onCancel && <button type="button" onClick={onCancel}>Cancel</button>}
      </div>
    </form>
  );
}
