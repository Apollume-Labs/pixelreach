import { type ChangeEvent, type ReactNode, useRef } from 'react';
import { openPlanner } from '../state/screen';
import { openFile } from './planFiles';

/** A button that asks for a plan file. */
export function OpenPlan({ children, onOpen }: { children: ReactNode; onOpen?: () => void }) {
  const picker = useRef<HTMLInputElement>(null);
  const open = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (file && (await openFile(file))) openPlanner();
    onOpen?.();
  };
  return (
    <>
      <button type="button" onClick={() => picker.current?.click()}>
        {children}
      </button>
      <input
        ref={picker}
        type="file"
        accept=".json,application/json"
        hidden
        aria-label="Open a plan"
        onChange={(event) => void open(event)}
      />
    </>
  );
}
