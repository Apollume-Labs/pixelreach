import { covers, toSolid } from './blocking';
import { CELL, COARSE_CELLS, createGrid, FINE_CELLS, rate, shareOf } from './coverage';
import { modelRuns } from './optics';
import { MAX_CAMERAS } from './schema';
import type { Camera, Model, Point, Project } from './types';
import { clamp, DEG, wrapDegrees } from './vec';

export type Change =
  | { kind: 'input'; input: number }
  | { kind: 'tiles'; tilesX: number; tilesY: number }
  | { kind: 'lens'; cameraId: string; fov: number }
  | { kind: 'aim'; cameraId: string; pan: number; tilt: number }
  | { kind: 'height'; cameraId: string; height: number }
  | { kind: 'camera'; camera: Camera };

export interface Suggestion {
  change: Change;
  /** Share of the counted ground seen well before the change. */
  before: number;
  /** The same share after the change. */
  good: number;
  /** Work for the model on one frame, compared with now. 1 is the same. */
  workload: number;
}

const INPUTS = [640, 960, 1280, 1920, 2560];
const TILES = [
  [2, 1],
  [2, 2],
  [3, 2],
] as const;
const LENSES = [20, 30, 40, 50, 60, 75, 90, 105];
const HEIGHTS = [2.5, 3, 4, 5, 6, 8, 10];
const PAN_STEPS = [-60, -40, -25, -12, 0, 12, 25, 40, 60];
const TILTS = [8, 14, 20, 28, 38, 50];

export function applyChange(project: Project, change: Change): Project {
  const editCamera = (id: string, patch: Partial<Camera>): Project => ({
    ...project,
    cameras: project.cameras.map((c) => (c.id === id ? { ...c, ...patch } : c)),
  });
  switch (change.kind) {
    case 'input':
      return { ...project, model: { ...project.model, input: change.input } };
    case 'tiles':
      return {
        ...project,
        model: { ...project.model, tilesX: change.tilesX, tilesY: change.tilesY },
      };
    case 'lens':
      return editCamera(change.cameraId, { fov: change.fov });
    case 'aim':
      return editCamera(change.cameraId, { pan: change.pan, tilt: change.tilt });
    case 'height':
      return editCamera(change.cameraId, { height: change.height });
    case 'camera':
      return { ...project, cameras: [...project.cameras, change.camera] };
  }
}

/** Input pixels the model works through for one frame of every camera. */
export function workloadOf(model: Model, cameras: readonly Camera[]): number {
  return cameras.reduce(
    (sum, c) => sum + modelRuns(model, c.pixelsWide, c.pixelsHigh).length * model.input ** 2,
    0,
  );
}

/** Places where a camera could be fixed: the edge of the site and walls that are tall enough. */
function mounts(project: Project, height: number): Point[] {
  const { width, depth } = project.site;
  const inset = 0.3;
  const spots: Point[] = [];
  for (const x of [inset, width / 2, width - inset]) {
    for (const y of [inset, depth / 2, depth - inset]) {
      if (x !== width / 2 || y !== depth / 2) spots.push({ x, y });
    }
  }
  for (const block of project.blocks.filter((b) => b.height >= height).slice(0, 6)) {
    const cos = Math.cos(block.angle * DEG);
    const sin = Math.sin(block.angle * DEG);
    for (const [u, v] of [
      [block.width / 2 + inset, 0],
      [-block.width / 2 - inset, 0],
      [0, block.depth / 2 + inset],
      [0, -block.depth / 2 - inset],
    ] as const) {
      spots.push({ x: block.x + u * cos - v * sin, y: block.y + u * sin + v * cos });
    }
  }
  const solids = project.blocks.map(toSolid);
  return spots.filter(
    (p) =>
      p.x >= 0 && p.x <= width && p.y >= 0 && p.y <= depth && !solids.some((s) => covers(s, p)),
  );
}

const round = (value: number, step: number) => Number((Math.round(value / step) * step).toFixed(3));

/** The best few on the coarse grid are compared again on the fine one. */
const FINALISTS = 3;

/** Works out the share seen well after a change, without repeating what the change leaves alone. */
function createJudge(project: Project, maxCells: number) {
  const grid = createGrid(project, maxCells);
  const others = new Map<string, Uint8Array>();
  const without = (id: string) => {
    let values = others.get(id);
    if (!values) {
      values = rate(
        grid,
        project,
        project.cameras.filter((c) => c.id !== id),
      );
      others.set(id, values);
    }
    return values;
  };
  return (change: Change): number => {
    const after = applyChange(project, change);
    const id =
      change.kind === 'camera'
        ? change.camera.id
        : 'cameraId' in change
          ? change.cameraId
          : undefined;
    const values =
      id === undefined
        ? rate(grid, after)
        : rate(
            grid,
            after,
            after.cameras.filter((c) => c.id === id),
            without(id),
          );
    return shareOf(grid, values, CELL.good);
  };
}

/**
 * Tries changes one at a time and returns those that help, best first, at most one of each kind.
 * Lens, height and aim are tried for one camera: the given one, or else the first.
 */
export function suggest(project: Project, cameraId: string | null, limit = 5): Suggestion[] {
  const fineGrid = createGrid(project);
  const now = shareOf(fineGrid, rate(fineGrid, project), CELL.good);
  const base = workloadOf(project.model, project.cameras);
  const coarse = createJudge(project, COARSE_CELLS);
  const fine = createJudge(project, FINE_CELLS);
  const pick = (changes: Change[]): Change | null => {
    const finalists = changes
      .map((change) => ({ change, good: coarse(change) }))
      .sort((a, b) => b.good - a.good)
      .slice(0, FINALISTS)
      .map(({ change }) => ({ change, good: fine(change) }));
    return (
      finalists.reduce<(typeof finalists)[number] | null>(
        (best, next) => (best && best.good >= next.good ? best : next),
        null,
      )?.change ?? null
    );
  };

  const winners: (Change | null)[] = [];
  const { model } = project;
  const largestFrame = Math.max(0, ...project.cameras.map((c) => c.pixelsWide));
  const nextInput = INPUTS.find((v) => v > model.input && model.input < largestFrame);
  if (nextInput) winners.push({ kind: 'input', input: nextInput });

  // Listed from few to many, so that a draw goes to the smaller set.
  winners.push(
    pick(
      TILES.filter(([x, y]) => x * y > model.tilesX * model.tilesY).map(([tilesX, tilesY]) => ({
        kind: 'tiles',
        tilesX,
        tilesY,
      })),
    ),
  );

  const camera = project.cameras.find((c) => c.id === cameraId) ?? project.cameras[0];
  if (camera) {
    winners.push(
      pick(
        LENSES.filter((fov) => fov !== camera.fov).map((fov) => ({
          kind: 'lens',
          cameraId: camera.id,
          fov,
        })),
      ),
      pick(
        HEIGHTS.filter((height) => height !== camera.height).map((height) => ({
          kind: 'height',
          cameraId: camera.id,
          height,
        })),
      ),
      pick(
        PAN_STEPS.flatMap((turn) =>
          TILTS.map((tilt) => ({
            kind: 'aim' as const,
            cameraId: camera.id,
            pan: wrapDegrees(round(camera.pan + turn, 1)),
            tilt,
          })),
        ),
      ),
    );
  }

  if (project.cameras.length < MAX_CAMERAS) {
    const like: Omit<Camera, 'id' | 'name' | 'x' | 'y' | 'pan' | 'tilt'> = camera
      ? {
          height: camera.height,
          fov: camera.fov,
          pixelsWide: camera.pixelsWide,
          pixelsHigh: camera.pixelsHigh,
          exposure: camera.exposure,
        }
      : { height: 4, fov: 90, pixelsWide: 3840, pixelsHigh: 2160, exposure: 1 / 100 };
    const ids = new Set(project.cameras.map((c) => c.id));
    let n = project.cameras.length + 1;
    while (ids.has(`camera-${n}`)) n++;
    winners.push(
      pick(
        mounts(project, like.height).flatMap((spot) => {
          const middle =
            Math.atan2(project.site.depth / 2 - spot.y, project.site.width / 2 - spot.x) / DEG;
          return [-50, 0, 50].flatMap((turn) =>
            [14, 28].map((tilt) => ({
              kind: 'camera' as const,
              camera: {
                ...like,
                id: `camera-${n}`,
                name: `Camera ${n}`,
                x: clamp(round(spot.x, 0.1), 0, project.site.width),
                y: clamp(round(spot.y, 0.1), 0, project.site.depth),
                pan: wrapDegrees(Math.round(middle + turn)),
                tilt,
              },
            })),
          );
        }),
      ),
    );
  }

  return winners
    .filter((change) => change !== null)
    .map((change) => {
      const after = applyChange(project, change);
      return {
        change,
        before: now,
        good: fine(change),
        workload: base === 0 ? 1 : workloadOf(after.model, after.cameras) / base,
      };
    })
    .filter((s) => s.good >= now + 0.01)
    .sort((a, b) => b.good - a.good)
    .slice(0, limit);
}
