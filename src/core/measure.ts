import { isBlocked, type Solid, toSolid } from './blocking';
import {
  bestRun,
  createLens,
  type Lens,
  type ModelRun,
  modelRuns,
  project,
  type Rect,
} from './optics';
import type { Camera, Point, Project, Rules, Target } from './types';
import { clamp, DEG, type Vec3 } from './vec';

/**
 * How well the model can see a target, from best to worst.
 * - good: at or above the minimum size
 * - small: at least half the minimum size
 * - tiny: below half the minimum size
 * - hidden: in frame, but a block or the edge of the frame hides too much of it
 * - outside: not in frame
 */
export type Verdict = 'good' | 'small' | 'tiny' | 'hidden' | 'outside';

const RANK: Record<Verdict, number> = { good: 4, small: 3, tiny: 2, hidden: 1, outside: 0 };

export interface Measurement {
  verdict: Verdict;
  /** Object size in camera pixels: the square root of the box area. */
  cameraPixels: number;
  /** The same size once the frame has been shrunk to the model input. */
  modelPixels: number;
  /** Share of the object that is in frame and not hidden. */
  share: number;
  /** Straight-line distance from the lens to the middle of the object, in metres. */
  distance: number;
  /** Angle at which the camera looks down on the object, in degrees. */
  lookDown: number;
  /** Longest smear at the model input, for a target that crosses the view. */
  blurPixels: number;
  /** Longest exposure that keeps the smear within one model pixel, in seconds. */
  sharpExposure: number;
  /** True when the target was measured facing along y, false along x. */
  turned: boolean;
  /** The object's box in camera pixels, cut to the frame. */
  box: Rect | null;
}

/** Everything about one camera that does not change from one ground point to the next. */
export interface Viewer {
  camera: Camera;
  lens: Lens;
  runs: ModelRun[];
  solids: readonly Solid[];
}

export const createViewer = (
  camera: Camera,
  project_: Project,
  solids: readonly Solid[] = project_.blocks.map(toSolid),
): Viewer => ({
  camera,
  lens: createLens(camera),
  runs: modelRuns(project_.model, camera.pixelsWide, camera.pixelsHigh),
  solids,
});

/** Edges are cut this far in front of the lens, because nothing behind it can be projected. */
const NEAR = 0.05;
const SAMPLE_SPREAD = 0.8;
const SAMPLE_HEIGHTS = [0.1, 0.5, 0.9];

function measureHeading(
  viewer: Viewer,
  target: Target,
  rules: Rules,
  at: Point,
  alongX: boolean,
): Measurement {
  const { lens, camera } = viewer;
  const halfX = (alongX ? target.length : target.width) / 2;
  const halfY = (alongX ? target.width : target.length) / 2;
  const middle: Vec3 = [at.x, at.y, target.height / 2];
  const dx = at.x - camera.x;
  const dy = at.y - camera.y;
  const ground = Math.hypot(dx, dy);
  const drop = camera.height - target.height / 2;
  const result: Measurement = {
    verdict: 'outside',
    cameraPixels: 0,
    modelPixels: 0,
    share: 0,
    distance: Math.hypot(ground, drop),
    lookDown: Math.atan2(drop, ground) / DEG,
    blurPixels: 0,
    sharpExposure: Infinity,
    turned: !alongX,
    box: null,
  };

  // Bit 0 is x, bit 1 is y, bit 2 is z.
  const corners = Array.from({ length: 8 }, (_, bits): Vec3 => [
    at.x + (bits & 1 ? halfX : -halfX),
    at.y + (bits & 2 ? halfY : -halfY),
    bits & 4 ? target.height : 0,
  ]);
  const depths = corners.map((corner) => project(lens, corner).depth);

  let left = Infinity;
  let right = -Infinity;
  let top = Infinity;
  let bottom = -Infinity;
  const include = (point: Vec3) => {
    const { u, v } = project(lens, point);
    left = Math.min(left, u);
    right = Math.max(right, u);
    top = Math.min(top, v);
    bottom = Math.max(bottom, v);
  };
  for (let from = 0; from < 8; from++) {
    const near = depths[from]!;
    if (near >= NEAR) include(corners[from]!);
    for (const bit of [1, 2, 4]) {
      const to = from ^ bit;
      const far = depths[to]!;
      if (near >= NEAR || far <= NEAR) continue;
      // This edge crosses the cutting plane.
      const t = (NEAR - near) / (far - near);
      const a = corners[from]!;
      const b = corners[to]!;
      include([a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1]), a[2] + t * (b[2] - a[2])]);
    }
  }
  if (right <= 0 || left >= lens.wide || bottom <= 0 || top >= lens.high) return result;

  const box: Rect = {
    left: clamp(left, 0, lens.wide),
    right: clamp(right, 0, lens.wide),
    top: clamp(top, 0, lens.high),
    bottom: clamp(bottom, 0, lens.high),
  };
  const run = bestRun(viewer.runs, box);
  result.box = box;
  result.cameraPixels = Math.sqrt((box.right - box.left) * (box.bottom - box.top));
  result.modelPixels = result.cameraPixels * run.scale;
  const pixelsPerMetre = (lens.focal / Math.max(NEAR, project(lens, middle).depth)) * run.scale;
  result.blurPixels = target.speed * camera.exposure * pixelsPerMetre;
  result.sharpExposure = target.speed > 0 ? 1 / (target.speed * pixelsPerMetre) : Infinity;

  // Nine points on an upright plane through the middle of the object, square to the view.
  const sideX = ground > 0 ? -dy / ground : 1;
  const sideY = ground > 0 ? dx / ground : 0;
  const reach = (Math.abs(sideX) * halfX + Math.abs(sideY) * halfY) * SAMPLE_SPREAD;
  let inView = 0;
  for (const offset of [-reach, 0, reach]) {
    for (const level of SAMPLE_HEIGHTS) {
      const point: Vec3 = [at.x + sideX * offset, at.y + sideY * offset, target.height * level];
      const p = project(lens, point);
      const inFrame = p.depth > 0 && p.u >= 0 && p.u <= lens.wide && p.v >= 0 && p.v <= lens.high;
      if (inFrame && !isBlocked(viewer.solids, lens.position, point)) inView++;
    }
  }
  result.share = inView / 9;
  if (inView === 0 || result.share < rules.minShare) result.verdict = 'hidden';
  else if (result.modelPixels >= rules.minPixels) result.verdict = 'good';
  else if (result.modelPixels >= rules.minPixels / 2) result.verdict = 'small';
  else result.verdict = 'tiny';
  return result;
}

/** Negative when a is seen worse than b. */
export function compareMeasurements(a: Measurement, b: Measurement): number {
  return RANK[a.verdict] - RANK[b.verdict] || a.modelPixels - b.modelPixels;
}

/**
 * Measures a target that stands at a ground point. A target that is longer than it is wide is
 * tried in two directions and the worse one counts, because nobody chooses how a car parks.
 */
export function measure(viewer: Viewer, target: Target, rules: Rules, at: Point): Measurement {
  const first = measureHeading(viewer, target, rules, at, true);
  if (target.length === target.width) return first;
  const second = measureHeading(viewer, target, rules, at, false);
  return compareMeasurements(first, second) <= 0 ? first : second;
}

export interface CameraMeasurement extends Measurement {
  camera: Camera;
}

/** The camera that sees a ground point best, or null without cameras. */
export function measureBest(project_: Project, at: Point): CameraMeasurement | null {
  const solids = project_.blocks.map(toSolid);
  let best: CameraMeasurement | null = null;
  for (const camera of project_.cameras) {
    const found = measure(
      createViewer(camera, project_, solids),
      project_.target,
      project_.rules,
      at,
    );
    if (!best || compareMeasurements(found, best) > 0) best = { ...found, camera };
  }
  return best;
}

/** What a chosen camera sees of the sample target. Without a choice, the best camera answers. */
export function measureProbe(project_: Project, cameraId: string | null): CameraMeasurement | null {
  const camera = project_.cameras.find((c) => c.id === cameraId);
  if (!camera) return measureBest(project_, project_.probe);
  const viewer = createViewer(camera, project_);
  return { ...measure(viewer, project_.target, project_.rules, project_.probe), camera };
}
