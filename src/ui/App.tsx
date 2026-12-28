import { useCallback, useEffect, useMemo, useState } from 'react';
import { flushSync } from 'react-dom';
import { computeCoverage } from '../core/coverage';
import { measureProbe } from '../core/measure';
import { usePlanner } from '../state/store';
import type { SiteScene } from '../view/SiteScene';
import { usePlannerResults } from '../workers/usePlannerResults';
import { Items } from './Items';
import { ModelView } from './ModelView';
import { Report, type ReportProps } from './Report';
import { Setup } from './Setup';
import { SiteView } from './SiteView';
import { Suggestions } from './Suggestions';
import { TopBar } from './TopBar';
import { headline } from './wording';

const isTyping = (target: EventTarget | null) =>
  target instanceof HTMLElement && target.matches('input:not([type=range]), select, textarea');

function useShortcuts() {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (isTyping(event.target)) return;
      const { undo, redo, selection, remove } = usePlanner.getState();
      const command = event.ctrlKey || event.metaKey;
      const key = event.key.toLowerCase();
      if (command && key === 'z') {
        event.preventDefault();
        if (event.shiftKey) redo();
        else undo();
      } else if (command && key === 'y') {
        event.preventDefault();
        redo();
      } else if (key === 'delete' && selection && selection.kind !== 'probe') {
        remove(selection.kind, selection.id);
      }
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, []);
}

export function App() {
  const project = usePlanner((s) => s.project);
  const cameraId = usePlanner((s) => (s.selection?.kind === 'camera' ? s.selection.id : null));
  const fromAbove = usePlanner((s) => s.fromAbove);
  const notice = usePlanner((s) => s.notice);
  const canUndo = usePlanner((s) => s.past.length > 0);
  const canRedo = usePlanner((s) => s.future.length > 0);
  const { add, undo, redo, setFromAbove, notify } = usePlanner.getState();
  const { coverage, suggestions, failed } = usePlannerResults(project, cameraId);
  const [scene, setScene] = useState<SiteScene | null>(null);
  const [report, setReport] = useState<ReportProps | null>(null);
  const onScene = useCallback((next: SiteScene | null) => setScene(next), []);
  useShortcuts();

  const found = useMemo(() => measureProbe(project, cameraId), [project, cameraId]);

  // Runs for the button and for the browser's own print command.
  useEffect(() => {
    const prepare = () => {
      const fresh = coverage?.project === project ? coverage.value : computeCoverage(project);
      scene?.setCoverage(fresh, project.site);
      const picture = scene?.snapshot() ?? null;
      flushSync(() => setReport({ project, coverage: fresh, picture }));
    };
    addEventListener('beforeprint', prepare);
    return () => removeEventListener('beforeprint', prepare);
  }, [scene, project, coverage]);

  return (
    <>
      <div className="app">
        <TopBar onPrint={() => window.print()} />
        {notice && (
          <div
            className={`notice ${notice.tone}`}
            role={notice.tone === 'error' ? 'alert' : 'status'}
          >
            <p>{notice.text}</p>
            {notice.link && (
              <input
                type="text"
                readOnly
                aria-label="Link to this plan"
                value={notice.link}
                onFocus={(event) => event.target.select()}
              />
            )}
            <button type="button" onClick={() => notify(null)}>
              Close
            </button>
          </div>
        )}
        {failed && (
          <div className="notice error" role="alert">
            <p>The calculation stopped. Reload the page. Your plan is saved in this browser.</p>
          </div>
        )}
        <div className="workspace">
          <main>
            <div className="finding">
              <h1 aria-live="polite">{headline(project, coverage?.value ?? null)}</h1>
              <ul className="key">
                <li className="good">Large enough</li>
                <li className="small">Small, often missed</li>
                <li className="unseen">Too small or hidden</li>
              </ul>
            </div>
            <SiteView coverage={coverage} turned={found?.turned ?? false} onScene={onScene} />
            <div className="tools">
              <button type="button" onClick={() => add('camera')}>
                Add camera
              </button>
              <button type="button" onClick={() => add('block')}>
                Add block
              </button>
              <button type="button" onClick={() => add('zone')}>
                Add area
              </button>
              <button
                type="button"
                aria-pressed={fromAbove}
                onClick={() => setFromAbove(!fromAbove)}
              >
                From above
              </button>
              <button type="button" onClick={() => scene?.frameSite()}>
                Show all
              </button>
              <button type="button" onClick={undo} disabled={!canUndo}>
                Undo
              </button>
              <button type="button" onClick={redo} disabled={!canRedo}>
                Redo
              </button>
            </div>
          </main>
          <aside aria-label="Details and settings">
            <ModelView scene={scene} found={found} />
            <Suggestions list={suggestions} />
            <Items />
            <Setup />
            <p className="limits">
              An estimate for flat ground and a lens without distortion. It says whether the object
              is large enough, not whether your model will find it. Nothing leaves your browser.
            </p>
          </aside>
        </div>
      </div>
      {report && <Report {...report} />}
    </>
  );
}
