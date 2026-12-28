import { modelRuns } from '../core/optics';
import { LIMITS } from '../core/schema';
import { TARGET_KINDS, TARGET_NAMES, TARGETS } from '../core/targets';
import type { Project, Target, TargetKind } from '../core/types';
import { usePlanner } from '../state/store';
import { Choice } from './Choice';
import { Field } from './Field';

const INPUTS = [640, 960, 1280, 1920].map((value) => ({ value, label: String(value) }));
const TILES = [
  { value: '1x1', label: 'None' },
  { value: '2x1', label: '2 × 1' },
  { value: '2x2', label: '2 × 2' },
  { value: '3x2', label: '3 × 2' },
];

const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** The model, what it looks for and the rules that count as seen. */
export function Setup() {
  const project = usePlanner((s) => s.project);
  const edit = usePlanner((s) => s.edit);
  const endMerge = usePlanner((s) => s.endMerge);
  const { model, target, rules, site } = project;

  const set = <K extends 'model' | 'target' | 'rules' | 'site'>(
    key: K,
    patch: Partial<Project[K]>,
  ) => {
    edit((p) => ({ ...p, [key]: { ...p[key], ...patch } }), `${key}:${Object.keys(patch).join()}`);
  };
  const setSize = (patch: Partial<Target>) => set('target', { kind: 'custom', ...patch });
  const setSite = (patch: Partial<Project['site']>) =>
    edit((p) => fitToSite({ ...p, site: { ...p.site, ...patch } }), 'site');

  const camera = project.cameras[0];
  const runs = camera ? modelRuns(model, camera.pixelsWide, camera.pixelsHigh).length : 1;

  return (
    <section className="setup">
      <h2>Model and target</h2>
      <Choice
        legend="Model input, px"
        options={INPUTS}
        value={model.input}
        onChange={(input) => set('model', { input })}
      />
      <Choice
        legend="Cut the frame into tiles"
        options={TILES}
        value={`${model.tilesX}x${model.tilesY}`}
        onChange={(value) => {
          const [tilesX, tilesY] = value.split('x').map(Number) as [number, number];
          set('model', { tilesX, tilesY });
        }}
      />
      {runs > 1 && (
        <p className="muted">
          The model runs {runs} times on each frame: every tile and the whole.
        </p>
      )}
      <label className="select">
        <span>Look for</span>
        <select
          value={target.kind}
          onChange={(event) => {
            const kind = event.target.value as TargetKind;
            edit((p) => ({
              ...p,
              target: kind === 'custom' ? { ...p.target, kind } : TARGETS[kind],
            }));
          }}
        >
          {TARGET_KINDS.map((kind) => (
            <option key={kind} value={kind}>
              {kind === 'custom' ? 'Something else' : capital(TARGET_NAMES[kind].many)}
            </option>
          ))}
        </select>
      </label>
      <details>
        <summary>Sizes, limits and site</summary>
        <div className="fields">
          <Field
            label="Smallest size, px"
            value={rules.minPixels}
            limits={LIMITS.minPixels}
            onChange={(minPixels) => set('rules', { minPixels })}
            onDone={endMerge}
          />
          <Field
            label="Part in view, %"
            value={Math.round(rules.minShare * 100)}
            limits={[10, 100]}
            onChange={(share) => set('rules', { minShare: share / 100 })}
            onDone={endMerge}
          />
          <Field
            label="Target length"
            unit="m"
            step={0.05}
            value={target.length}
            limits={LIMITS.targetSide}
            onChange={(length) => setSize({ length })}
            onDone={endMerge}
          />
          <Field
            label="Target width"
            unit="m"
            step={0.05}
            value={target.width}
            limits={LIMITS.targetSide}
            onChange={(width) => setSize({ width })}
            onDone={endMerge}
          />
          <Field
            label="Target height"
            unit="m"
            step={0.05}
            value={target.height}
            limits={LIMITS.targetSide}
            onChange={(height) => setSize({ height })}
            onDone={endMerge}
          />
          <Field
            label="Target speed"
            unit="m/s"
            step={0.1}
            value={target.speed}
            limits={LIMITS.speed}
            onChange={(speed) => set('target', { speed })}
            onDone={endMerge}
          />
          <Field
            label="Site width"
            unit="m"
            value={site.width}
            limits={LIMITS.siteWidth}
            onChange={(width) => setSite({ width })}
            onDone={endMerge}
          />
          <Field
            label="Site depth"
            unit="m"
            value={site.depth}
            limits={LIMITS.siteDepth}
            onChange={(depth) => setSite({ depth })}
            onDone={endMerge}
          />
        </div>
      </details>
    </section>
  );
}

/** Keeps everything on the site when it gets smaller. */
export function fitToSite(project: Project): Project {
  const { width, depth } = project.site;
  const inside = <T extends { x: number; y: number }>(item: T): T => ({
    ...item,
    x: Math.min(item.x, width),
    y: Math.min(item.y, depth),
  });
  return {
    ...project,
    cameras: project.cameras.map(inside),
    blocks: project.blocks.map(inside),
    zones: project.zones.map(inside),
    probe: inside(project.probe),
  };
}
