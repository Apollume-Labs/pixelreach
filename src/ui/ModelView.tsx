import { useEffect, useMemo, useRef, useState } from 'react';
import { createViewer, measure, measureBest } from '../core/measure';
import { bestRun, type Rect } from '../core/optics';
import { TARGET_NAMES } from '../core/targets';
import { usePlanner } from '../state/store';
import { closeUp } from '../view/closeUp';
import { FrameCamera } from '../view/FrameCamera';
import type { SiteScene } from '../view/SiteScene';
import { percent, shutter, trim, verdictLine } from './wording';

function show(canvas: HTMLCanvasElement | null, picture: ImageData): void {
  if (!canvas) return;
  canvas.width = picture.width;
  canvas.height = picture.height;
  canvas.getContext('2d')!.putImageData(picture, 0, 0);
}

/** The same piece of the frame twice: as recorded, and as the model gets it. */
export function ModelView({ scene }: { scene: SiteScene | null }) {
  const project = usePlanner((s) => s.project);
  const selection = usePlanner((s) => s.selection);
  const [split, setSplit] = useState(50);
  const [whole, setWhole] = useState(false);
  const frameCamera = useRef<FrameCamera | null>(null);
  const recorded = useRef<HTMLCanvasElement>(null);
  const received = useRef<HTMLCanvasElement>(null);

  // The selected camera, or the one that sees the sample target best.
  const { camera, found } = useMemo(() => {
    const selected =
      selection?.kind === 'camera' ? project.cameras.find((c) => c.id === selection.id) : undefined;
    if (selected) {
      const viewer = createViewer(selected, project);
      return {
        camera: selected,
        found: measure(viewer, project.target, project.rules, project.probe),
      };
    }
    const best = measureBest(project, project.probe);
    return { camera: best?.camera ?? null, found: best };
  }, [project, selection]);

  const frame = useMemo(() => {
    if (!camera) return null;
    const { pixelsWide, pixelsHigh } = camera;
    const full: Rect = { left: 0, top: 0, right: pixelsWide, bottom: pixelsHigh };
    const { runs } = createViewer(camera, project);
    const box = found?.box ?? null;
    const showWhole = whole || !box;
    return {
      region: showWhole ? full : closeUp(box, pixelsWide, pixelsHigh),
      scale: (box ? bestRun(runs, box) : runs[0]!).scale,
      box,
      showWhole,
      shape: showWhole ? pixelsWide / pixelsHigh : undefined,
    };
  }, [camera, found, project, whole]);

  useEffect(
    () => () => {
      frameCamera.current?.destroy();
      frameCamera.current = null;
    },
    [],
  );

  useEffect(() => {
    if (!scene || !camera || !frame) return;
    // After the 3D view has taken over the same change.
    const id = requestAnimationFrame(() => {
      frameCamera.current ??= new FrameCamera();
      const picture = frameCamera.current.draw(scene.scene, camera, frame.region, frame.scale);
      show(recorded.current, picture.camera);
      show(received.current, picture.model);
    });
    return () => cancelAnimationFrame(id);
  }, [scene, camera, frame, project]);

  const { one } = TARGET_NAMES[project.target.kind];
  const inFrame = found && found.verdict !== 'outside';
  const asPercent = (value: number, total: number) => `${(value / total) * 100}%`;

  return (
    <section className="model-view" aria-label="What the model gets">
      {camera && frame && (
        <>
          <div className="picture" style={frame.shape ? { aspectRatio: frame.shape } : undefined}>
            <canvas
              ref={recorded}
              role="img"
              aria-label={`The ${one} as ${camera.name} records it`}
            />
            <canvas
              ref={received}
              className="received"
              role="img"
              aria-label={`The same picture as the model gets it`}
              style={{ clipPath: `inset(0 0 0 ${split}%)` }}
            />
            {frame.showWhole && frame.box && (
              <div
                className="box"
                style={{
                  left: asPercent(frame.box.left, camera.pixelsWide),
                  top: asPercent(frame.box.top, camera.pixelsHigh),
                  width: asPercent(frame.box.right - frame.box.left, camera.pixelsWide),
                  height: asPercent(frame.box.bottom - frame.box.top, camera.pixelsHigh),
                }}
              />
            )}
            <div className="split" style={{ left: `${split}%` }} />
            <span className="tag tag-camera">
              {camera.name}, {camera.pixelsWide} px
            </span>
            <span className="tag tag-model">Model, {project.model.input} px</span>
          </div>
          <div className="compare">
            <label>
              <span>Compare</span>
              <input
                type="range"
                min={0}
                max={100}
                value={split}
                onChange={(event) => setSplit(Number(event.target.value))}
              />
            </label>
            <button type="button" aria-pressed={whole} onClick={() => setWhole(!whole)}>
              Whole frame
            </button>
          </div>
        </>
      )}
      <h2 className="verdict">{verdictLine(project, camera, found)}</h2>
      {inFrame && (
        <>
          <p className="muted">
            {camera!.name} records {Math.round(found.cameraPixels)} px.{' '}
            {found.verdict === 'hidden'
              ? 'A block or the edge of the frame hides the rest.'
              : found.modelPixels < found.cameraPixels - 0.5
                ? 'Most detail is lost when the frame is shrunk for the model.'
                : 'Nothing is lost on the way to the model.'}
          </p>
          <dl className="facts">
            <div>
              <dt>Distance</dt>
              <dd>{trim(found.distance)} m</dd>
            </div>
            <div>
              <dt>In view</dt>
              <dd>{percent(found.share)}</dd>
            </div>
            <div>
              <dt>Looks down</dt>
              <dd>{Math.round(found.lookDown)}°</dd>
            </div>
            <div>
              <dt>Motion blur</dt>
              <dd>{trim(found.blurPixels)} px</dd>
            </div>
            {Number.isFinite(found.sharpExposure) && (
              <div>
                <dt>Sharp up to</dt>
                <dd>{shutter(found.sharpExposure)}</dd>
              </div>
            )}
          </dl>
        </>
      )}
    </section>
  );
}
