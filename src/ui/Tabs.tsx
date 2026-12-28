import { type KeyboardEvent, type ReactNode, useRef } from 'react';
import { type Tab, usePlanner } from '../state/store';

const TABS: readonly { id: Tab; label: string }[] = [
  { id: 'help', label: 'What helps' },
  { id: 'site', label: 'Site' },
  { id: 'model', label: 'Model' },
];

/** Three parts of which one is open. The arrow keys move between them. */
export function Tabs({ parts }: { parts: Record<Tab, ReactNode> }) {
  const tab = usePlanner((s) => s.tab);
  const setTab = usePlanner((s) => s.setTab);
  const list = useRef<HTMLDivElement>(null);
  const onKey = (event: KeyboardEvent) => {
    const step = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
    if (step === 0) return;
    const from = TABS.findIndex((t) => t.id === tab);
    const to = (from + step + TABS.length) % TABS.length;
    setTab(TABS[to]!.id);
    list.current?.querySelectorAll('button')[to]?.focus();
  };
  return (
    <>
      <div className="tabs" role="tablist" aria-label="Settings" ref={list} onKeyDown={onKey}>
        {TABS.map(({ id, label }) => (
          <button
            key={id}
            id={`tab-${id}`}
            type="button"
            role="tab"
            aria-selected={id === tab}
            aria-controls="tab-panel"
            tabIndex={id === tab ? 0 : -1}
            onClick={() => setTab(id)}
          >
            {label}
          </button>
        ))}
      </div>
      <div className="tab-panel" id="tab-panel" role="tabpanel" aria-labelledby={`tab-${tab}`}>
        {parts[tab]}
      </div>
    </>
  );
}
