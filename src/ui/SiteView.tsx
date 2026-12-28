import { useEffect, useRef, useState } from 'react';
import { usePlanner } from '../state/store';
import { SiteScene } from '../view/SiteScene';
import type { PlannerResults } from '../workers/usePlannerResults';

interface Props {
  coverage: PlannerResults['coverage'];
  /** True when the sample target faces along the site instead of across it. */
  turned: boolean;
  onScene: (scene: SiteScene | null) => void;
}

export function SiteView({ coverage, turned, onScene }: Props) {
  const container = useRef<HTMLDivElement>(null);
  const [scene, setScene] = useState<SiteScene | null>(null);
  const [failed, setFailed] = useState(false);
  const project = usePlanner((s) => s.project);
  const selection = usePlanner((s) => s.selection);
  const fromAbove = usePlanner((s) => s.fromAbove);
  const loads = usePlanner((s) => s.loads);

  useEffect(() => {
    let created: SiteScene;
    try {
      created = new SiteScene(container.current!, {
        onSelect: (picked) => usePlanner.getState().select(picked),
        onMove: (target, to) => usePlanner.getState().move(target, to),
        onMoveEnd: () => usePlanner.getState().endMerge(),
      });
    } catch (error) {
      console.error('The 3D view could not start:', error);
      // Only known once the browser has refused, so it can't be worked out while rendering.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setFailed(true);
      return;
    }
    setScene(created);
    onScene(created);
    return () => {
      onScene(null);
      created.destroy();
    };
  }, [onScene]);

  useEffect(
    () => scene?.setProject(project, selection, turned),
    [scene, project, selection, turned],
  );
  useEffect(() => {
    if (coverage) scene?.setCoverage(coverage.value, coverage.project.site);
  }, [scene, coverage]);
  useEffect(() => scene?.setFromAbove(fromAbove), [scene, fromAbove, loads]);

  return (
    <div className="site-view" ref={container}>
      {failed && (
        <p className="no-3d" role="alert">
          Your browser can’t show 3D here. Turn on hardware acceleration or try another browser. The
          numbers still work.
        </p>
      )}
    </div>
  );
}
