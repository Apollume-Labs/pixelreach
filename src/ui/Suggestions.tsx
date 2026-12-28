import type { Suggestion } from '../core/suggest';
import { usePlanner } from '../state/store';
import { changeLabel, percent, workloadLabel } from './wording';

export function Suggestions({ list }: { list: Suggestion[] | null }) {
  const project = usePlanner((s) => s.project);
  const apply = usePlanner((s) => s.apply);
  return (
    <section className="suggestions" aria-busy={list === null}>
      <h2>What would help most</h2>
      {list === null && <p className="muted">Trying out changes…</p>}
      {list?.length === 0 && (
        <p className="muted">
          No single change adds more than 1%. Try moving a camera or marking the areas that matter.
        </p>
      )}
      {list && list.length > 0 && (
        <ul>
          {list.map((suggestion) => (
            <li key={suggestion.change.kind}>
              <button type="button" onClick={() => apply(suggestion.change)}>
                <span className="change">{changeLabel(suggestion.change, project)}</span>
                <span className="gain">{percent(suggestion.good)}</span>
                <span className="cost">{workloadLabel(suggestion.workload)}</span>
                <span className="bar" aria-hidden="true">
                  <span style={{ width: `${suggestion.good * 100}%` }} />
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
