import { useEffect, useRef, useState } from 'react';
import type { CameraMeasurement } from '../core/measure';
import { usePlanner } from '../state/store';
import { type SiteLabel, SiteScene } from '../view/SiteScene';
import type { PlannerResults } from '../workers/usePlannerResults';

interface Props {
  coverage: PlannerResults['coverage'];
  found: CameraMeasurement | null;
  onScene: (scene: SiteScene | null) => void;
}

const PROBE = 'probe';

const sampleText = (found: CameraMeasurement): string => {
  if (found.verdict === 'outside') return 'Not in the picture';
  if (found.verdict === 'hidden') return 'Hidden';
  return `${Math.floor(found.modelPixels)} px`;
};

export function SiteView({ coverage, found, onScene }: Props) {
  const container = useRef<HTMLDivElement>(null);
  const labels = useRef<HTMLDivElement>(null);
  const [scene, setScene] = useState<SiteScene | null>(null);
  const [failed, setFailed] = useState(false);
  const project = usePlanner((s) => s.project);
  const selection = usePlanner((s) => s.selection);
  const fromAbove = usePlanner((s) => s.fromAbove);
  const loads = usePlanner((s) => s.loads);
  const turned = found?.turned ?? false;

  useEffect(() => {
    let created: SiteScene;
    try {
      created = new SiteScene(container.current!, {
        onSelect: (picked) => {
          const { select, setTab } = usePlanner.getState();
          select(picked);
          // The sample target has nothing to set but its place, which is being dragged already.
          if (picked && picked.kind !== 'probe') setTab('site');
        },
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
  useEffect(() => {
    if (!scene || !labels.current) return;
    const placed: SiteLabel[] = [];
    for (const element of labels.current.querySelectorAll<HTMLElement>('[data-of]')) {
      const id = element.dataset.of;
      const camera = project.cameras.find((c) => c.id === id);
      if (camera) placed.push({ element, at: { x: camera.x, y: camera.y, z: camera.height } });
      else if (id === PROBE) {
        placed.push({ element, at: { ...project.probe, z: project.target.height } });
      }
    }
    scene.setLabels(placed);
  }, [scene, project]);

  return (
    <div className="site-view" ref={container}>
      {/* The same names and sizes are in the side panel, so a screen reader can skip these. */}
      {scene && (
        <div className="labels" ref={labels} aria-hidden="true">
          {project.cameras.map((camera) => (
            <span key={camera.id} data-of={camera.id} className="label-camera">
              {camera.name}
            </span>
          ))}
          {found && (
            <span data-of={PROBE} className="label-sample">
              {sampleText(found)}
            </span>
          )}
        </div>
      )}
      {failed && (
        <p className="no-3d" role="alert">
          Your browser can’t show 3D here. Turn on hardware acceleration or try another browser. The
          numbers still work.
        </p>
      )}
    </div>
  );
}
