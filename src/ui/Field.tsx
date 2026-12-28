import { type KeyboardEvent, useId, useState } from 'react';
import { clamp } from '../core/vec';

interface Props {
  label: string;
  value: number;
  limits: readonly [number, number];
  /** Live values come from a slider that is still moving. */
  onChange: (value: number, live: boolean) => void;
  unit?: string;
  step?: number;
  /** Range of the slider, where the useful part is smaller than the limits. */
  slider?: readonly [number, number];
  onDone?: () => void;
}

const decimals = (step: number) => String(step).split('.')[1]?.length ?? 0;

/**
 * A number that can be typed, and dragged when a slider range is given. A typed number is used on
 * Enter or when the field is left, so that the 1 of 15 never counts.
 */
export function Field({ label, value, limits, onChange, unit, step = 1, slider, onDone }: Props) {
  const id = useId();
  const [draft, setDraft] = useState<string | null>(null);
  const [min, max] = limits;
  const shown = String(Number(value.toFixed(Math.max(2, decimals(step)))));

  const commit = (text: string) => {
    const typed = Number(text);
    if (text.trim() === '' || !Number.isFinite(typed)) return;
    const next = clamp(Number(typed.toFixed(4)), min, max);
    if (next !== value) onChange(next, false);
  };
  const finish = () => {
    if (draft !== null && draft !== shown) commit(draft);
    setDraft(null);
  };
  const onKey = (event: KeyboardEvent) => {
    if (event.key === 'Enter') finish();
    const direction = event.key === 'ArrowUp' ? 1 : event.key === 'ArrowDown' ? -1 : 0;
    if (direction === 0) return;
    event.preventDefault();
    commit(String(Number(draft ?? shown) + direction * step));
    setDraft(null);
  };

  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <span className="field-number">
        <input
          id={id}
          type="number"
          inputMode="decimal"
          min={min}
          max={max}
          step={step}
          value={draft ?? shown}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={onKey}
          onBlur={finish}
        />
        {unit && <span aria-hidden="true">{unit}</span>}
      </span>
      {slider && (
        <input
          type="range"
          aria-label={unit ? `${label}, ${unit}` : label}
          min={slider[0]}
          max={slider[1]}
          step={step}
          value={clamp(value, slider[0], slider[1])}
          onChange={(event) => onChange(Number(event.target.value), true)}
          onPointerUp={onDone}
          onBlur={onDone}
        />
      )}
    </div>
  );
}
