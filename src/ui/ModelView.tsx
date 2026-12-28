import { useEffect, useMemo, useRef, useState } from 'react';
import { covers, toSolid } from '../core/blocking';
import { type CameraMeasurement, createViewer } from '../core/measure';
import { bestRun, type Rect } from '../core/optics';
import { TARGET_NAMES } from '../core/targets';
import { usePlanner } from '../state/store';
import { closeUp } from '../view/closeUp';
import { FrameCamera } from '../view/FrameCamera';
import { Icon } from './Icon';
import { factsLine, trim, verdictLine } from './wording';

function show(canvas: HTMLCanvasElement | null, picture: ImageData): void {
  if (!canvas) return;
  canvas.width = picture.width;
  canvas.height = picture.height;
  canvas.getContext('2d')!.putImageData(picture, 0, 0);
}

/** How large the sample is at the model, against what it needs and what the camera records. */
function SizeBar({ found, needed }: { found: CameraMeasurement; needed: number }) {
  const { cameraPixels, modelPixels, verdict } = found;
  const end = Math.max(cameraPixels, needed);
  const at = (pixels: number) => (pixels / end) * 100;
  const mark = at(needed);
  return (
    <div className="size-bar" aria-hidden="true">
      <div className="track">
        <span
          className={verdict === 'good' ? 'enough' : 'too-small'}
          style={{ width: `${at(modelPixels)}%` }}
        />
      </div>
      <span className="needed" style={{ left: `${mark}%` }} />
      <span
        className="needed-label"
        style={mark > 65 ? { right: `${100 - mark}%` } : { left: `${mark}%` }}
      >
        {trim(needed)} px needed
      </span>
      {/* The two labels would lie on each other when the numbers are close. */}
      {mark < 35 && <span className="recorded-label">{Math.round(cameraPixels)} px recorded</span>}
    </div>
  );
}

interface Props {
  found: CameraMeasurement | null;
}

/** The same piece of the frame twice: as recorded, and as the model gets it. */
export function ModelView({ found }: Props) {
  const project = usePlanner((s) => s.project);
  const camera = found?.camera ?? null;
  const turned = found?.turned ?? false;
  const [split, setSplit] = useState(50);
  const [whole, setWhole] = useState(false);
  const frameCamera = useRef<FrameCamera | null>(null);
  const recorded = useRef<HTMLCanvasElement>(null);
  const received = useRef<HTMLCanvasElement>(null);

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
    if (!camera || !frame) return;
    const id = requestAnimationFrame(() => {
      try {
        frameCamera.current ??= new FrameCamera();
      } catch {
        return; // Without 3D the numbers still work. The site view says what is wrong.
      }
      frameCamera.current.setProject(project, turned);
      const picture = frameCamera.current.draw(camera, frame.region, frame.scale);
      show(recorded.current, picture.camera);
      show(received.current, picture.model);
    });
    return () => cancelAnimationFrame(id);
  }, [camera, frame, project, turned]);

  const { one } = TARGET_NAMES[project.target.kind];
  const around =
    camera && project.blocks.find((b) => camera.height < b.height && covers(toSolid(b), camera));
  const inFrame = found && !around && found.verdict !== 'outside';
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
            <input
              className="split"
              type="range"
              min={0}
              max={100}
              value={split}
              aria-label="Compare the camera picture with the model picture"
              onChange={(event) => setSplit(Number(event.target.value))}
            />
            <div className="split-line" style={{ left: `${split}%` }} aria-hidden="true">
              <span>
                <Icon name="slide" />
              </span>
            </div>
            <span className="tag tag-camera">
              {inFrame ? `Camera records ${Math.round(found.cameraPixels)} px` : camera.name}
            </span>
            <span className="tag tag-model">
              {inFrame ? `Model gets ${Math.floor(found.modelPixels)} px` : 'Model'}
            </span>
            <button
              type="button"
              className="whole"
              aria-pressed={whole}
              onClick={() => setWhole(!whole)}
            >
              Whole frame
            </button>
          </div>
        </>
      )}
      <h2 className="verdict">
        {around
          ? `${camera.name} is inside ${around.name}, so it sees nothing. Move it out.`
          : verdictLine(project, camera, found)}
      </h2>
      {inFrame && (
        <>
          <SizeBar found={found} needed={project.rules.minPixels} />
          <p className="facts">{factsLine(found)}</p>
        </>
      )}
    </section>
  );
}
