import { type Trial, usePlanner } from '../state/store';
import { Icon } from './Icon';
import { Menu } from './Menu';
import { changeLabel, percent } from './wording';

const ADD = [
  { kind: 'camera', label: 'Camera' },
  { kind: 'block', label: 'Block' },
  { kind: 'zone', label: 'Area that counts' },
] as const;

/** Adding things and turning the view. */
export function Toolbar({ onShowAll }: { onShowAll: () => void }) {
  const fromAbove = usePlanner((s) => s.fromAbove);
  const { add, setFromAbove } = usePlanner.getState();
  return (
    <div className="tools">
      <div className="tool-group wide-only">
        {ADD.map(({ kind, label }) => (
          <button key={kind} type="button" aria-label={`Add ${label}`} onClick={() => add(kind)}>
            <Icon name="plus" />
            {label}
          </button>
        ))}
      </div>
      <Menu
        className="narrow-only opens-up"
        label={
          <>
            <Icon name="plus" />
            Add
          </>
        }
      >
        {(close) => (
          <div className="menu-list">
            {ADD.map(({ kind, label }) => (
              <button
                key={kind}
                type="button"
                onClick={() => {
                  add(kind);
                  close();
                }}
              >
                {label}
              </button>
            ))}
          </div>
        )}
      </Menu>
      <div className="tool-group">
        <button type="button" aria-pressed={!fromAbove} onClick={() => setFromAbove(false)}>
          3D
        </button>
        <button type="button" aria-pressed={fromAbove} onClick={() => setFromAbove(true)}>
          From above
        </button>
        <button type="button" onClick={onShowAll}>
          Show all
        </button>
      </div>
    </div>
  );
}

interface TrialProps {
  trial: Trial;
  /** Shares of the ground seen well. Null while they are being worked out. */
  before: number | null;
  now: number | null;
  /** Called once the trial has ended, because the buttons are gone then. */
  onDone: () => void;
}

/** Takes the place of the tools while a suggestion is being tried. */
export function TrialBar({ trial, before, now, onDone }: TrialProps) {
  const { keep, goBack } = usePlanner.getState();
  const end = (action: () => void) => () => {
    action();
    onDone();
  };
  return (
    <div className="trial" role="status">
      <p>
        <strong>Trying it out: </strong>
        {changeLabel(trial.change, trial.before)}.{' '}
        <span className="muted">
          {before !== null && `Before: ${percent(before)}`}
          {before !== null && now !== null && `, now: ${percent(now)}`}
        </span>
      </p>
      <div className="tool-group">
        <button type="button" onClick={end(goBack)}>
          Go back
        </button>
        <button type="button" className="primary" onClick={end(keep)}>
          Keep this change
        </button>
      </div>
    </div>
  );
}
