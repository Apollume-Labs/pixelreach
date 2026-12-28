import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { computeCoverage } from '../core/coverage';
import { measureProbe } from '../core/measure';
import { suggest } from '../core/suggest';
import { usePlanner } from '../state/store';
import { drawReportPictures } from '../view/reportPictures';
import type { SiteScene } from '../view/SiteScene';
import { usePlannerResults } from '../workers/usePlannerResults';
import { Finding } from './Finding';
import { Items } from './Items';
import { ModelView } from './ModelView';
import { Notices } from './Notices';
import { Report, type ReportProps } from './Report';
import { Setup } from './Setup';
import { SiteView } from './SiteView';
import { Suggestions } from './Suggestions';
import { Tabs } from './Tabs';
import { Toolbar, TrialBar } from './Toolbar';
import { TopBar } from './TopBar';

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

export function Planner() {
  const project = usePlanner((s) => s.project);
  const trial = usePlanner((s) => s.trial);
  const cameraId = usePlanner((s) => (s.selection?.kind === 'camera' ? s.selection.id : null));
  const { coverage, suggestions, failed } = usePlannerResults(
    project,
    trial ? trial.before : project,
    trial ? trial.cameraId : cameraId,
  );
  const [scene, setScene] = useState<SiteScene | null>(null);
  const [report, setReport] = useState<ReportProps | null>(null);
  const main = useRef<HTMLElement>(null);
  const onScene = useCallback((next: SiteScene | null) => setScene(next), []);
  useShortcuts();

  const found = useMemo(() => measureProbe(project, cameraId), [project, cameraId]);

  // Runs for the button and for the browser's own print command.
  useEffect(() => {
    const prepare = () => {
      const fresh = coverage?.project === project ? coverage.value : computeCoverage(project);
      const helpful = (!trial && suggestions) || suggest(project, cameraId);
      const pictures = drawReportPictures(scene, project, fresh, found);
      flushSync(() =>
        setReport({ project, coverage: fresh, suggestions: helpful, found, pictures }),
      );
    };
    addEventListener('beforeprint', prepare);
    return () => removeEventListener('beforeprint', prepare);
  }, [scene, project, trial, cameraId, coverage, suggestions, found]);

  return (
    <>
      <div className="app">
        <TopBar onPrint={() => window.print()} />
        <Notices />
        {failed && (
          <div className="notice error" role="alert">
            <p>The calculation stopped. Reload the page. Your plan is saved in this browser.</p>
          </div>
        )}
        <div className="workspace">
          <main ref={main} tabIndex={-1}>
            <Finding coverage={coverage?.value ?? null} />
            <SiteView coverage={coverage} found={found} onScene={onScene} />
            {trial ? (
              <TrialBar
                trial={trial}
                before={suggestions?.[0]?.before ?? null}
                now={coverage?.project === project ? coverage.value.good : null}
                onDone={() => main.current?.focus({ preventScroll: true })}
              />
            ) : (
              <Toolbar onShowAll={() => scene?.frameSite()} />
            )}
          </main>
          <aside aria-label="Details and settings">
            <ModelView found={found} />
            <Tabs
              parts={{
                help: <Suggestions list={suggestions} />,
                site: <Items found={found} />,
                model: <Setup />,
              }}
            />
          </aside>
        </div>
      </div>
      {report && <Report {...report} />}
    </>
  );
}
