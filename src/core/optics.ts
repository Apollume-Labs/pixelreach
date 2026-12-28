import type { Camera, Model } from './types';
import { cross, DEG, dot, sub, type Vec3 } from './vec';

/** Share of a tile that it has in common with its neighbour. */
export const TILE_OVERLAP = 0.2;

export interface Rect {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export interface Lens {
  position: Vec3;
  forward: Vec3;
  right: Vec3;
  up: Vec3;
  /** Focal length in pixels. */
  focal: number;
  wide: number;
  high: number;
}

/** An ideal lens without distortion, level with the horizon. */
export function createLens(camera: Camera): Lens {
  const pan = camera.pan * DEG;
  const tilt = camera.tilt * DEG;
  const forward: Vec3 = [
    Math.cos(tilt) * Math.cos(pan),
    Math.cos(tilt) * Math.sin(pan),
    -Math.sin(tilt),
  ];
  const right: Vec3 = [Math.sin(pan), -Math.cos(pan), 0];
  return {
    position: [camera.x, camera.y, camera.height],
    forward,
    right,
    up: cross(right, forward),
    focal: camera.pixelsWide / 2 / Math.tan((camera.fov * DEG) / 2),
    wide: camera.pixelsWide,
    high: camera.pixelsHigh,
  };
}

export interface Projection {
  u: number;
  v: number;
  /** Distance along the viewing direction. Zero or less is behind the camera. */
  depth: number;
}

export function project(lens: Lens, point: Vec3): Projection {
  const ray = sub(point, lens.position);
  const depth = dot(ray, lens.forward);
  return {
    u: lens.wide / 2 + (lens.focal * dot(ray, lens.right)) / depth,
    v: lens.high / 2 - (lens.focal * dot(ray, lens.up)) / depth,
    depth,
  };
}

export const verticalFov = (camera: Camera): number =>
  (2 * Math.atan((Math.tan((camera.fov * DEG) / 2) * camera.pixelsHigh) / camera.pixelsWide)) / DEG;

/** One pass of the model over a part of the frame. */
export interface ModelRun {
  region: Rect;
  /** Model pixels per camera pixel. Never above 1: enlarging a frame adds no detail. */
  scale: number;
}

/**
 * The passes the model makes over one frame. With tiles, the whole frame is also passed
 * once, so that large objects that no tile holds are still found.
 */
export function modelRuns(model: Model, wide: number, high: number): ModelRun[] {
  const scaleOf = (w: number, h: number) => Math.min(1, model.input / Math.max(w, h));
  const runs: ModelRun[] = [
    { region: { left: 0, top: 0, right: wide, bottom: high }, scale: scaleOf(wide, high) },
  ];
  if (model.tilesX * model.tilesY <= 1) return runs;

  const tileWide = wide / (model.tilesX - (model.tilesX - 1) * TILE_OVERLAP);
  const tileHigh = high / (model.tilesY - (model.tilesY - 1) * TILE_OVERLAP);
  const scale = scaleOf(tileWide, tileHigh);
  for (let row = 0; row < model.tilesY; row++) {
    for (let col = 0; col < model.tilesX; col++) {
      const left = col * tileWide * (1 - TILE_OVERLAP);
      const top = row * tileHigh * (1 - TILE_OVERLAP);
      runs.push({
        region: { left, top, right: left + tileWide, bottom: top + tileHigh },
        scale,
      });
    }
  }
  return runs;
}

const TOLERANCE = 1e-6;

/** The pass that shows a box largest, among those that hold it whole. */
export function bestRun(runs: readonly ModelRun[], box: Rect): ModelRun {
  let best = runs[0]!;
  for (const run of runs) {
    const { region } = run;
    const whole =
      box.left >= region.left - TOLERANCE &&
      box.right <= region.right + TOLERANCE &&
      box.top >= region.top - TOLERANCE &&
      box.bottom <= region.bottom + TOLERANCE;
    if (whole && run.scale > best.scale) best = run;
  }
  return best;
}
