import type { Decision } from '../../src/domain/types';
import type { Analysis } from '../../src/engine/analysis';

const points = (n: number) => `${Number(n.toFixed(1))} points`;
const percent = (p: number) => `${Math.round(p * 100)}%`;

export function DecisionCard({ decision, analysis, onEdit }: { decision: Decision; analysis: Analysis; onEdit: (what: 'options' | 'numbers') => void }) {
  const action = (id: string) => decision.actions.find((a) => a.id === id)!.name;
  const explanation = (id: string) => decision.hypotheses.find((h) => h.id === id)!.statement;
  const top = analysis.unknowns[0];
  const pair = decision.hypotheses.length === 2;

  return (
    <>
      <section className="card">
        <h3>Best choice with what you know today</h3>
        <p className="answer">{action(analysis.bestActionId)}</p>
        {top ? (
          <>
            <h3>The question that could change it</h3>
            {pair
              ? <p>Which is the real cause: “{decision.hypotheses[0]!.statement}” or “{decision.hypotheses[1]!.statement}”</p>
              : <p>Is this the real cause: “{explanation(top.hypothesisId)}”</p>}
            <p>There is a {percent(top.changeProbability)} chance the answer would make another option better. Finding out is worth at most {points(top.value)}, so skip any test that costs more than that.</p>
          </>
        ) : (
          <p><strong>Act now.</strong> Further experimentation is not worth the cost: no answer to these questions would change the choice.</p>
        )}
      </section>

      <details>
        <summary>Explain</summary>
        <p className="muted">Every number comes from your team's estimates, not from AI and not from measurements.</p>
        <table>
          <thead><tr><th scope="col">Option</th>{decision.hypotheses.map((h) => <th scope="col" key={h.id}>{h.statement} ({percent(h.prior)})</th>)}<th scope="col">Average</th></tr></thead>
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
        <p>Knowing the true cause for certain would add {points(analysis.perfectInformation)} on average. No test can be worth more.</p>
        <h3>How sure is this?</h3>
        <ul>
          {analysis.priorSwitches.map((s) => (
            <li key={s.hypothesisId}>“{action(s.toActionId)}” takes the lead if “{explanation(s.hypothesisId)}” is {percent(s.at)} likely instead of {percent(decision.hypotheses.find((h) => h.id === s.hypothesisId)!.prior)}.</li>
          ))}
          {analysis.fragile.length === 0
            ? <li>No single score being wrong by 10 points would change the choice.</li>
            : analysis.fragile.map((f) => (
              <li key={`${f.actionId}-${f.hypothesisId}`}>The choice changes to “{action(f.toActionId)}” if “{action(f.actionId)}” scored 10 points {f.change < 0 ? 'less' : 'more'} when “{explanation(f.hypothesisId)}”</li>
            ))}
        </ul>
      </details>
      <div className="actions">
        <button type="button" onClick={() => onEdit('numbers')}>Change estimates</button>
        <button type="button" onClick={() => onEdit('options')}>Edit options</button>
      </div>
    </>
  );
}
