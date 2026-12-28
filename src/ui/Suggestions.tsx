import type { Suggestion } from '../core/suggest';
import { usePlanner } from '../state/store';
import { changeLabel, percent, workloadLabel } from './wording';

/** Single changes that help. A press shows one on the site, a second press takes it back. */
export function Suggestions({ list }: { list: Suggestion[] | null }) {
  const plan = usePlanner((s) => s.trial?.before ?? s.project);
  const tried = usePlanner((s) => s.trial?.change ?? null);
  const { tryOut, goBack } = usePlanner.getState();
  return (
    <div className="suggestions" aria-busy={list === null}>
      {list === null && <p className="muted">Trying out changes…</p>}
      {list?.length === 0 && (
        <p className="muted">
          No single change adds more than 1%. Try moving a camera or marking the areas that matter.
        </p>
      )}
      {list && list.length > 0 && (
        <ul>
          {list.map(({ change, before, good, workload }) => (
            <li key={change.kind}>
              <button
                type="button"
                aria-pressed={change === tried}
                onClick={() => (change === tried ? goBack() : tryOut(change))}
              >
                <span className="change">{changeLabel(change, plan)}</span>
                <span className="gain">{percent(good)}</span>
                <span className="cost">{workloadLabel(workload)}</span>
                <span className="bar" aria-hidden="true">
                  <span className="after" style={{ width: `${good * 100}%` }} />
                  <span className="before" style={{ width: `${before * 100}%` }} />
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
