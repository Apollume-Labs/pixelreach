import { useEffect, useRef } from 'react';

import type { CameraMeasurement } from '../core/measure';
import { LIMITS } from '../core/schema';
import type { Block, Camera, Point, Zone } from '../core/types';
import { TARGET_NAMES } from '../core/targets';
import { type ItemKind, type Selection, usePlanner } from '../state/store';
import { Field } from './Field';
import { shutter } from './wording';

const RESOLUTIONS = [
  { label: '3840 × 2160', pixelsWide: 3840, pixelsHigh: 2160 },
  { label: '2592 × 1944', pixelsWide: 2592, pixelsHigh: 1944 },
  { label: '2560 × 1440', pixelsWide: 2560, pixelsHigh: 1440 },
  { label: '1920 × 1080', pixelsWide: 1920, pixelsHigh: 1080 },
  { label: '1280 × 720', pixelsWide: 1280, pixelsHigh: 720 },
];
const SHUTTERS = [25, 50, 100, 250, 500, 1000];

function Name({ kind, item }: { kind: ItemKind; item: { id: string; name: string } }) {
  const updateItem = usePlanner((s) => s.updateItem);
  return (
    <label className="text">
      <span>Name</span>
      <input
        type="text"
        maxLength={80}
        defaultValue={item.name}
        key={`${item.id}:${item.name}`}
        onBlur={(event) => {
          const name = event.target.value.trim();
          if (name && name !== item.name) updateItem(kind, item.id, { name });
          else event.target.value = item.name;
        }}
        onKeyDown={(event) => {
          if (event.key === 'Enter') event.currentTarget.blur();
        }}
      />
    </label>
  );
}

function Position({ target, at }: { target: NonNullable<Selection>; at: Point }) {
  const site = usePlanner((s) => s.project.site);
  const move = usePlanner((s) => s.move);
  const endMerge = usePlanner((s) => s.endMerge);
  const to = (point: Point) => {
    move(target, point);
    endMerge();
  };
  return (
    <>
      <Field
        label="Across"
        unit="m"
        step={0.1}
        value={at.x}
        limits={[0, site.width]}
        onChange={(x) => to({ x, y: at.y })}
      />
      <Field
        label="Along"
        unit="m"
        step={0.1}
        value={at.y}
        limits={[0, site.depth]}
        onChange={(y) => to({ x: at.x, y })}
      />
    </>
  );
}

function CameraFields({ camera, found }: { camera: Camera; found: CameraMeasurement | null }) {
  const target = usePlanner((s) => TARGET_NAMES[s.project.target.kind].one);
  const updateItem = usePlanner((s) => s.updateItem);
  const endMerge = usePlanner((s) => s.endMerge);

  const set = (patch: Partial<Camera>, live = false) =>
    updateItem('camera', camera.id, patch, live);
  const speed = Math.round(1 / camera.exposure);
  const known = RESOLUTIONS.some(
    (r) => r.pixelsWide === camera.pixelsWide && r.pixelsHigh === camera.pixelsHigh,
  );
  return (
    <>
      <div className="fields">
        <Field
          label="Direction"
          unit="°"
          value={camera.pan}
          limits={[0, 360]}
          slider={[0, 359]}
          onChange={(pan, live) => set({ pan: pan % 360 }, live)}
          onDone={endMerge}
        />
        <Field
          label="Tilt down"
          unit="°"
          value={camera.tilt}
          limits={LIMITS.tilt}
          slider={LIMITS.tilt}
          onChange={(tilt, live) => set({ tilt }, live)}
          onDone={endMerge}
        />
        <Field
          label="Field of view"
          unit="°"
          value={camera.fov}
          limits={LIMITS.fov}
          slider={[10, 120]}
          onChange={(fov, live) => set({ fov }, live)}
          onDone={endMerge}
        />
        <Field
          label="Height"
          unit="m"
          step={0.1}
          value={camera.height}
          limits={LIMITS.cameraHeight}
          slider={[1, 12]}
          onChange={(height, live) => set({ height }, live)}
          onDone={endMerge}
        />
        <Position target={{ kind: 'camera', id: camera.id }} at={camera} />
        <label className="select">
          <span>Resolution</span>
          <select
            value={`${camera.pixelsWide}x${camera.pixelsHigh}`}
            onChange={(event) => {
              const [pixelsWide, pixelsHigh] = event.target.value.split('x').map(Number) as [
                number,
                number,
              ];
              set({ pixelsWide, pixelsHigh });
            }}
          >
            {!known && (
              <option value={`${camera.pixelsWide}x${camera.pixelsHigh}`}>
                {camera.pixelsWide} × {camera.pixelsHigh}
              </option>
            )}
            {RESOLUTIONS.map((r) => (
              <option key={r.label} value={`${r.pixelsWide}x${r.pixelsHigh}`}>
                {r.label}
              </option>
            ))}
          </select>
        </label>
        <label className="select">
          <span>Shutter</span>
          <select value={speed} onChange={(e) => set({ exposure: 1 / Number(e.target.value) })}>
            {[...new Set([...SHUTTERS, speed])]
              .sort((a, b) => a - b)
              .map((value) => (
                <option key={value} value={value}>
                  1/{value} s
                </option>
              ))}
          </select>
        </label>
      </div>
      {found && found.verdict !== 'outside' && Number.isFinite(found.sharpExposure) && (
        <p className="muted">
          The {target} stays sharp with a shutter of {shutter(found.sharpExposure)} or faster.
        </p>
      )}
    </>
  );
}

function BlockFields({ block }: { block: Block }) {
  const updateItem = usePlanner((s) => s.updateItem);
  const endMerge = usePlanner((s) => s.endMerge);
  const set = (patch: Partial<Block>) => updateItem('block', block.id, patch);
  return (
    <div className="fields">
      <Position target={{ kind: 'block', id: block.id }} at={block} />
      {(['width', 'depth'] as const).map((side) => (
        <Field
          key={side}
          label={side === 'width' ? 'Width' : 'Depth'}
          unit="m"
          step={0.1}
          value={block[side]}
          limits={LIMITS.blockSide}
          onChange={(value) => set({ [side]: value })}
          onDone={endMerge}
        />
      ))}
      <Field
        label="Height"
        unit="m"
        step={0.1}
        value={block.height}
        limits={LIMITS.blockHeight}
        onChange={(height) => set({ height })}
        onDone={endMerge}
      />
      <Field
        label="Turned by"
        unit="°"
        value={block.angle}
        limits={[0, 360]}
        onChange={(angle) => set({ angle: angle % 360 })}
        onDone={endMerge}
      />
    </div>
  );
}

function ZoneFields({ zone }: { zone: Zone }) {
  const updateItem = usePlanner((s) => s.updateItem);
  const endMerge = usePlanner((s) => s.endMerge);
  return (
    <div className="fields">
      <Position target={{ kind: 'zone', id: zone.id }} at={zone} />
      {(['width', 'depth'] as const).map((side) => (
        <Field
          key={side}
          label={side === 'width' ? 'Width' : 'Depth'}
          unit="m"
          step={0.5}
          value={zone[side]}
          limits={LIMITS.zoneSide}
          onChange={(value) => updateItem('zone', zone.id, { [side]: value })}
          onDone={endMerge}
        />
      ))}
    </div>
  );
}

/** Everything on the site, and the settings of what is selected. */
export function Items({ found }: { found: CameraMeasurement | null }) {
  const project = usePlanner((s) => s.project);
  const selection = usePlanner((s) => s.selection);
  const select = usePlanner((s) => s.select);
  const remove = usePlanner((s) => s.remove);
  const editor = useRef<HTMLDivElement>(null);

  const camera = selection?.kind === 'camera' && project.cameras.find((c) => c.id === selection.id);
  const block = selection?.kind === 'block' && project.blocks.find((b) => b.id === selection.id);
  const zone = selection?.kind === 'zone' && project.zones.find((z) => z.id === selection.id);
  const item = camera || block || zone;
  const id = item ? item.id : null;

  // Bring the settings into view when something is picked in the 3D view.
  const first = useRef(true);
  useEffect(() => {
    if (first.current) first.current = false;
    else if (id && matchMedia('(min-width: 961px)').matches) {
      editor.current?.scrollIntoView({ block: 'nearest' });
    }
  }, [id]);

  const list = (kind: ItemKind, title: string, items: { id: string; name: string }[]) =>
    items.length > 0 && (
      <div role="group" aria-label={title}>
        {items.map((entry) => (
          <button
            key={entry.id}
            type="button"
            aria-pressed={entry.id === id}
            onClick={() => select({ kind, id: entry.id })}
          >
            {entry.name}
          </button>
        ))}
      </div>
    );

  return (
    <div className="items">
      <div className="chips">
        {list('camera', 'Cameras', project.cameras)}
        {list('block', 'Blocks', project.blocks)}
        {list('zone', 'Areas that count', project.zones)}
        <button
          type="button"
          aria-pressed={selection?.kind === 'probe'}
          onClick={() => select({ kind: 'probe' })}
        >
          Sample {TARGET_NAMES[project.target.kind].one}
        </button>
      </div>
      {selection?.kind === 'probe' && (
        <div className="editor">
          <div className="fields">
            <Position target={selection} at={project.probe} />
          </div>
        </div>
      )}
      {item && selection && (
        <div className="editor" ref={editor}>
          <Name kind={selection.kind} item={item} />
          {camera && <CameraFields key={camera.id} camera={camera} found={found} />}
          {block && <BlockFields key={block.id} block={block} />}
          {zone && <ZoneFields key={zone.id} zone={zone} />}
          <button type="button" className="remove" onClick={() => remove(selection.kind, item.id)}>
            Remove {item.name}
          </button>
        </div>
      )}
    </div>
  );
}
