import { fitToSite } from '../core/fit';
import { modelRuns } from '../core/optics';
import { LIMITS } from '../core/schema';
import { TARGET_KINDS, TARGET_NAMES, TARGETS } from '../core/targets';
import type { Project, Target, TargetKind } from '../core/types';
import { usePlanner } from '../state/store';
import { Choice } from './Choice';
import { Field } from './Field';
import { percent, trim } from './wording';

const INPUTS = [640, 960, 1280, 1920].map((value) => ({ value, label: String(value) }));
const TILES = [
  { value: '1x1', label: 'None' },
  { value: '2x1', label: '2 × 1' },
  { value: '2x2', label: '2 × 2' },
  { value: '3x2', label: '3 × 2' },
];

const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** Adds the current value when it is not one of the usual ones, so that something is always on. */
function withCurrent<T>(options: { value: T; label: string }[], value: T, label: string) {
  return options.some((o) => o.value === value) ? options : [...options, { value, label }];
}

/** The model, what it looks for and the rules that count as seen. */
export function Setup() {
  const project = usePlanner((s) => s.project);
  const edit = usePlanner((s) => s.edit);

  const { model, target, rules, site } = project;

  const set = <K extends 'model' | 'target' | 'rules' | 'site'>(
    key: K,
    patch: Partial<Project[K]>,
  ) => {
    edit((p) => ({ ...p, [key]: { ...p[key], ...patch } }));
  };
  const setSize = (patch: Partial<Target>) => set('target', { kind: 'custom', ...patch });
  const setSite = (patch: Partial<Project['site']>) =>
    edit((p) => fitToSite({ ...p, site: { ...p.site, ...patch } }));

  const tiles = `${model.tilesX}x${model.tilesY}`;
  const camera = project.cameras[0];
  const runs = camera ? modelRuns(model, camera.pixelsWide, camera.pixelsHigh).length : 1;

  return (
    <div className="setup">
      <Choice
        legend="Model input, px"
        options={withCurrent(INPUTS, model.input, String(model.input))}
        value={model.input}
        onChange={(input) => set('model', { input })}
      />
      <Choice
        legend="Cut the frame into tiles"
        options={withCurrent(TILES, tiles, `${model.tilesX} × ${model.tilesY}`)}
        value={tiles}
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
      <p className="muted">
        Seen well means at least {trim(rules.minPixels)} px at the model, with{' '}
        {percent(rules.minShare)} of the {TARGET_NAMES[target.kind].one} in view.
      </p>
      <details>
        <summary>Change limits and site size</summary>
        <div className="fields">
          <Field
            label="Smallest size, px"
            value={rules.minPixels}
            limits={LIMITS.minPixels}
            onChange={(minPixels) => set('rules', { minPixels })}
          />
          <Field
            label="Part in view, %"
            value={Math.round(rules.minShare * 100)}
            limits={[10, 100]}
            onChange={(share) => set('rules', { minShare: share / 100 })}
          />
          <Field
            label="Target length"
            unit="m"
            step={0.05}
            value={target.length}
            limits={LIMITS.targetSide}
            onChange={(length) => setSize({ length })}
          />
          <Field
            label="Target width"
            unit="m"
            step={0.05}
            value={target.width}
            limits={LIMITS.targetSide}
            onChange={(width) => setSize({ width })}
          />
          <Field
            label="Target height"
            unit="m"
            step={0.05}
            value={target.height}
            limits={LIMITS.targetSide}
            onChange={(height) => setSize({ height })}
          />
          <Field
            label="Target speed"
            unit="m/s"
            step={0.1}
            value={target.speed}
            limits={LIMITS.speed}
            onChange={(speed) => set('target', { speed })}
          />
          <Field
            label="Site width"
            unit="m"
            value={site.width}
            limits={LIMITS.siteWidth}
            onChange={(width) => setSite({ width })}
          />
          <Field
            label="Site depth"
            unit="m"
            value={site.depth}
            limits={LIMITS.siteDepth}
            onChange={(depth) => setSite({ depth })}
          />
        </div>
      </details>
      <p className="muted">
        An estimate for flat ground and a lens without distortion. It says whether the object is
        large enough, not whether your model will find it. Nothing leaves your browser.
      </p>
    </div>
  );
}
