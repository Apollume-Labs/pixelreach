import { covers, toSolid } from './blocking';
import { createViewer, measure, type Viewer } from './measure';
import type { Camera, Point, Project } from './types';

/** Cell values, ordered so that the higher one wins when cameras overlap. */
export const CELL = { ignored: 0, unseen: 1, small: 2, good: 3 } as const;

/** A rectangle of ground split into cells: the whole site, or one marked area. */
export interface Patch extends Point {
  width: number;
  depth: number;
  columns: number;
  rows: number;
  /** One CELL value for each cell, row by row from the corner nearest the origin. */
  values: Uint8Array;
}

export interface Coverage {
  patches: Patch[];
  /** Ground that counts, in square metres. */
  counted: number;
  /** Shares of that ground, from 0 to 1. */
  good: number;
  small: number;
}

const STEPS = [0.25, 0.5, 1, 2, 2.5, 5, 10];

export const FINE_CELLS = 7000;
export const COARSE_CELLS = 450;
/** Small areas still get enough cells to be judged. */
const LEAST_CELLS = 48;
const LEAST_PER_SIDE = 3;

/** The finest step that keeps a grid within a number of cells. */
export function cellSize(width: number, depth: number, maxCells: number): number {
  return (
    STEPS.find((step) => Math.ceil(width / step) * Math.ceil(depth / step) <= maxCells) ??
    STEPS.at(-1)!
  );
}

interface Cell extends Point {
  patch: number;
  index: number;
  area: number;
}

export interface Grid {
  patches: Omit<Patch, 'values'>[];
  /** The cells that count, in a fixed order. */
  cells: Cell[];
  counted: number;
}

/** Splits the ground that matters into cells and leaves out what is under a block. */
export function createGrid(project: Project, maxCells = FINE_CELLS): Grid {
  const { site, zones } = project;
  const areas = (zones.length > 0 ? zones : [{ x: 0, y: 0, ...site }])
    .map((zone) => ({
      x: zone.x,
      y: zone.y,
      width: Math.min(zone.width, site.width - zone.x),
      depth: Math.min(zone.depth, site.depth - zone.y),
    }))
    .filter((zone) => zone.width > 0 && zone.depth > 0);
  const total = areas.reduce((sum, a) => sum + a.width * a.depth, 0);
  const solids = project.blocks.map(toSolid);
  const grid: Grid = { patches: [], cells: [], counted: 0 };

  areas.forEach((area, patch) => {
    const budget = Math.max(LEAST_CELLS, (maxCells * area.width * area.depth) / total);
    const step = cellSize(area.width, area.depth, budget);
    const columns = Math.max(LEAST_PER_SIDE, Math.ceil(area.width / step));
    const rows = Math.max(LEAST_PER_SIDE, Math.ceil(area.depth / step));
    grid.patches.push({ ...area, columns, rows });
    const cellArea = (area.width / columns) * (area.depth / rows);
    for (let row = 0; row < rows; row++) {
      for (let column = 0; column < columns; column++) {
        const at = {
          x: area.x + ((column + 0.5) * area.width) / columns,
          y: area.y + ((row + 0.5) * area.depth) / rows,
        };
        // Ground in two areas counts once.
        const taken = areas
          .slice(0, patch)
          .some(
            (a) => at.x >= a.x && at.x <= a.x + a.width && at.y >= a.y && at.y <= a.y + a.depth,
          );
        if (taken || solids.some((solid) => covers(solid, at))) continue;
        grid.cells.push({ ...at, patch, index: row * columns + column, area: cellArea });
        grid.counted += cellArea;
      }
    }
  });
  return grid;
}

/**
 * The best CELL value of every cell in the grid. Values that other cameras already reached can be
 * passed in, so that they are not worked out again.
 */
export function rate(
  grid: Grid,
  project: Project,
  cameras: readonly Camera[] = project.cameras,
  already?: Uint8Array,
): Uint8Array {
  const solids = project.blocks.map(toSolid);
  const viewers: Viewer[] = cameras.map((camera) => createViewer(camera, project, solids));
  const values = already ? already.slice() : new Uint8Array(grid.cells.length).fill(CELL.unseen);
  grid.cells.forEach((cell, i) => {
    for (const viewer of viewers) {
      if (values[i] === CELL.good) return;
      const { verdict } = measure(viewer, project.target, project.rules, cell);
      if (verdict === 'good') values[i] = CELL.good;
      else if (verdict === 'small') values[i] = CELL.small;
    }
  });
  return values;
}

/** Share of the counted ground that has a value, from 0 to 1. */
export function shareOf(grid: Grid, values: Uint8Array, wanted: number): number {
  if (grid.cells.length === 0) return 0;
  let area = 0;
  let all = true;
  grid.cells.forEach((cell, i) => {
    if (values[i] === wanted) area += cell.area;
    else all = false;
  });
  return all ? 1 : area / grid.counted;
}

/** Checks the target on every cell of the ground that matters. */
export function computeCoverage(project: Project, maxCells = FINE_CELLS): Coverage {
  const grid = createGrid(project, maxCells);
  const rated = rate(grid, project);
  const patches = grid.patches.map((patch) => ({
    ...patch,
    values: new Uint8Array(patch.columns * patch.rows),
  }));
  grid.cells.forEach((cell, i) => {
    patches[cell.patch]!.values[cell.index] = rated[i]!;
  });
  return {
    patches,
    counted: grid.counted,
    good: shareOf(grid, rated, CELL.good),
    small: shareOf(grid, rated, CELL.small),
  };
}
