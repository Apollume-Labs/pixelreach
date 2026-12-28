import { useId, useState } from 'react';
import { clamp } from '../core/vec';

interface Props {
  label: string;
  value: number;
  limits: readonly [number, number];
  onChange: (value: number) => void;
  unit?: string;
  step?: number;
  /** Range of the slider, where the useful part is smaller than the limits. */
  slider?: readonly [number, number];
  onDone?: () => void;
}

const decimals = (step: number) => String(step).split('.')[1]?.length ?? 0;

/** A number that can be typed, and dragged when a slider range is given. */
export function Field({ label, value, limits, onChange, unit, step = 1, slider, onDone }: Props) {
  const id = useId();
  const [draft, setDraft] = useState<string | null>(null);
  const [min, max] = limits;
  const shown = String(Number(value.toFixed(Math.max(2, decimals(step)))));

  const type = (text: string) => {
    setDraft(text);
    const next = Number(text);
    if (text.trim() !== '' && next >= min && next <= max) onChange(next);
  };
  const finish = () => {
    if (draft !== null && draft.trim() !== '' && Number.isFinite(Number(draft))) {
      const next = clamp(Number(draft), min, max);
      if (next !== value) onChange(next);
    }
    setDraft(null);
    onDone?.();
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
          onChange={(event) => type(event.target.value)}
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
          onChange={(event) => onChange(Number(event.target.value))}
          onPointerUp={onDone}
          onBlur={onDone}
        />
      )}
    </div>
  );
}
