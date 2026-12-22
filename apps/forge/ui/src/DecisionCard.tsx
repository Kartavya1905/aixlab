import type { Decision, Experiment } from '../../src/domain/types';
import type { Analysis } from '../../src/engine/analysis';
import type { Advice } from '../../src/engine/experiment';
import { plain, shares } from '../../src/domain/text';
import { percent, points } from './format';

export function DecisionCard({ decision, analysis, advice, experiments, onEdit, onExperiments }: {
  decision: Decision; analysis: Analysis; advice: Advice | null; experiments: Experiment[];
  onEdit: (what: 'options' | 'numbers') => void; onExperiments: () => void;
}) {
  const action = (id: string) => decision.actions.find((a) => a.id === id)!.name;
  const explanation = (id: string) => decision.hypotheses.find((h) => h.id === id)!.statement;
  const best = action(analysis.bestActionId);
  const top = analysis.unknowns[0];
  const likely = shares(advice?.plan.map((p) => p.probability) ?? []);
  const priors = shares(decision.hypotheses.map((h) => h.prior));
  const pair = decision.hypotheses.length === 2;
  const chosen = experiments.find((e) => e.id === advice?.experimentId);
  const active = experiments.find((e) => e.status === 'approved' || e.status === 'running');
  const actNow = !top || advice?.kind === 'act-now';

  const card = active ? (
    <section className="card" aria-label="Recommendation">
      <p className="label">Waiting for one test</p>
      <p className="answer">{active.design.name}</p>
      <p>Until the result is in, the best choice is still “{plain(best)}”.</p>
      <button type="button" className="primary" onClick={onExperiments}>{active.status === 'running' ? 'Record the result' : 'Finish setting it up'}</button>
    </section>
  ) : (
      <section className="card" aria-label="Recommendation">
        <p className="label">{actNow ? 'Act now' : chosen ? 'Run one small test first' : 'Best choice with what you know today'}</p>
        <p className="answer">{chosen ? chosen.design.name : best}</p>
        {!top && <p>Further experimentation is not worth the cost: no answer to your open questions would change the choice.</p>}
        {top && actNow && <p>Further experimentation is not worth the cost: every test you compared costs more than it would teach you.</p>}
        {chosen && advice && (
          <ul>
            {advice.plan.map((p, i) => (
              <li key={p.outcomeId}>{p.outcomeId === 'yes' ? `If you see “${plain(chosen.design.yesResult)}”` : 'If you do not'} ({likely[i]} likely): <strong>{action(p.actionId)}</strong></li>
            ))}
          </ul>
        )}
        {top && !actNow && (
          <>
            <p className="label">The question that could change your decision</p>
            {pair ? (
              <p>Which is the real cause?<br />“{plain(decision.hypotheses[0]!.statement)}” or<br />“{plain(decision.hypotheses[1]!.statement)}”</p>
            ) : <p>Is this the real cause?<br />“{plain(explanation(top.hypothesisId))}”</p>}
            {!chosen && <p>There is a {percent(top.changeProbability)} chance the answer makes another option better.</p>}
            <button type="button" className="primary" onClick={onExperiments}>{chosen ? 'See this test' : 'Find a small test'}</button>
          </>
        )}
      </section>
  );

  return (
    <>
      {card}
      <details>
        <summary>Explain the numbers</summary>
        <p className="muted">Every number comes from your team's estimates, not from AI and not from measurements.</p>
        <div className="table">
          <table>
            <thead><tr><th scope="col">Option</th>{decision.hypotheses.map((h, i) => <th scope="col" key={h.id}>If true: {plain(h.statement)} ({priors[i]} likely)</th>)}<th scope="col">Average</th></tr></thead>
            <tbody>
              {analysis.ranking.map(({ actionId, utility }) => (
                <tr key={actionId}>
                  <th scope="row">{action(actionId)}</th>
                  {decision.hypotheses.map((h) => <td key={h.id}>{decision.actions.find((a) => a.id === actionId)!.utility[h.id]}</td>)}
                  <td>{Number(utility.toFixed(1))}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p>Knowing the true cause for certain would add {points(analysis.perfectInformation)} on average. No test can be worth more.</p>
        <h3>How sure is this?</h3>
        <ul>
          {(pair ? analysis.priorSwitches.slice(0, 1) : analysis.priorSwitches).map((s) => (
            <li key={s.hypothesisId}>“{plain(action(s.toActionId))}” takes the lead if “{plain(explanation(s.hypothesisId))}” is {percent(s.at)} likely instead of {percent(decision.hypotheses.find((h) => h.id === s.hypothesisId)!.prior)}.</li>
          ))}
          {analysis.fragile.length === 0
            ? <li>No single score being wrong by 10 points would change the choice.</li>
            : analysis.fragile.map((f) => (
              <li key={`${f.actionId}-${f.hypothesisId}`}>The choice changes to “{plain(action(f.toActionId))}” if “{plain(action(f.actionId))}” scored 10 points {f.change < 0 ? 'less' : 'more'} when this is true: “{plain(explanation(f.hypothesisId))}”</li>
            ))}
        </ul>
      </details>
      <div className="actions">
        <button type="button" onClick={() => onEdit('numbers')}>Change estimates</button>
        <button type="button" disabled={!!active} onClick={() => onEdit('options')}>Edit options</button>
      </div>
    </>
  );
}
