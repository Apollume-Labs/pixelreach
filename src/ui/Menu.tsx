import { type ReactNode, useCallback, useEffect, useId, useRef, useState } from 'react';

interface Props {
  label: ReactNode;
  className?: string;
  /** Gets a function that closes the menu. */
  children: (close: () => void) => ReactNode;
}

/** A button that opens a small panel. Escape, or a press anywhere else, closes it. */
export function Menu({ label, className = '', children }: Props) {
  const [open, setOpen] = useState(false);
  const id = useId();
  const root = useRef<HTMLDivElement>(null);
  const close = useCallback(() => {
    setOpen(false);
    document.getElementById(`${id}-button`)?.focus();
  }, [id]);

  useEffect(() => {
    if (!open) return;
    const outside = (event: Event) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') close();
    };
    document.addEventListener('keydown', onKey);
    document.addEventListener('pointerdown', outside, true);
    document.addEventListener('focusin', outside);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('pointerdown', outside, true);
      document.removeEventListener('focusin', outside);
    };
  }, [open, close]);

  return (
    <div className={`menu ${className}`} ref={root}>
      <button
        id={`${id}-button`}
        type="button"
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        onClick={() => setOpen(!open)}
      >
        {label}
      </button>
      {open && (
        <div className="menu-panel" id={id}>
          {children(close)}
        </div>
      )}
    </div>
  );
}
