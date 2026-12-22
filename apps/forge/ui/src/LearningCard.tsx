import type { Experiment } from '../../src/domain/types';
import { plain, shares } from '../../src/domain/text';

export function LearningCard({ experiments }: { experiments: Experiment[] }) {
  const finished = experiments.filter((e) => e.result).sort((a, b) => b.result!.recordedAt.localeCompare(a.result!.recordedAt));
  if (finished.length === 0) return <p className="muted">Nothing learned yet. The result of a test will appear here.</p>;
  return finished.map((e) => {
    const r = e.result!;
    const before = shares(r.beliefs.map((b) => b.before));
    const after = shares(r.beliefs.map((b) => b.after));
    const changed = r.choiceBefore !== r.choiceAfter;
    return (
      <section className="card" key={e.id}>
        <p className="label">{r.outcomeId === null ? 'Inconclusive' : changed ? 'This test changed your decision' : 'This test confirmed your decision'} {r.synthetic && <span className="lozenge neutral">Made-up data</span>}</p>
        <p className="answer">{r.choiceAfter}</p>
        <p>
          {r.outcomeId === null
            ? `“${e.design.name}” could not tell. Nothing you believed has changed.`
            : <>“{e.design.name}” {r.outcomeId === 'yes' ? 'showed' : 'did not show'} this: “{plain(e.design.yesResult)}”.{changed && ` Before the test, the best choice was “${plain(r.choiceBefore)}”.`}</>}
        </p>
        {r.note && <p>Note: {r.note}</p>}
        {r.outcomeId !== null && (
          <details>
            <summary>What you believe now</summary>
            <ul>{r.beliefs.map((b, i) => <li key={b.statement}>{plain(b.statement)}: {before[i]} → {after[i]} likely</li>)}</ul>
            <p className="muted">Worked out from this result and your team's own estimates.</p>
          </details>
        )}
      </section>
    );
  });
}
