import type { Coverage } from '../core/coverage';
import { usePlanner } from '../state/store';
import { findingOf, legendShares } from './wording';

/** The result in one large number, and what the colours on the ground mean. */
export function Finding({ coverage }: { coverage: Coverage | null }) {
  const project = usePlanner((s) => s.project);
  const { share, meaning } = findingOf(project, coverage);
  const shares = coverage && share !== null ? legendShares(coverage) : null;
  return (
    <div className="finding">
      <h1 aria-live="polite">
        {share !== null && <span className="share">{share} </span>}
        <span className={share === null ? 'message' : 'meaning'}>{meaning}</span>
      </h1>
      <ul className="key" aria-label="What the colours mean">
        <li className="good">
          <span>Large enough</span> <b>{shares?.good}</b>
        </li>
        <li className="small">
          <span>Small, often missed</span> <b>{shares?.small}</b>
        </li>
        <li className="unseen">
          <span>Too small or hidden</span> <b>{shares?.unseen}</b>
        </li>
      </ul>
    </div>
  );
}
