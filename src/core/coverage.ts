import { covers, toSolid } from './blocking';
import { createViewer, measure } from './measure';
import type { Project } from './types';

/** Cell values, ordered so that the higher one wins when cameras overlap. */
export const CELL = { ignored: 0, unseen: 1, small: 2, good: 3 } as const;

export interface Coverage {
  columns: number;
  rows: number;
  /** Side of a cell in metres. */
  cell: number;
  /** One CELL value for each cell, row by row from the origin. */
  values: Uint8Array;
  counted: number;
  /** Shares of the counted ground, from 0 to 1. */
  good: number;
  small: number;
}

const STEPS = [0.25, 0.5, 1, 2, 2.5, 5, 10];

/** The finest step that keeps the grid within a number of cells. */
export function cellSize(width: number, depth: number, maxCells: number): number {
  return (
    STEPS.find((step) => Math.ceil(width / step) * Math.ceil(depth / step) <= maxCells) ??
    STEPS.at(-1)!
  );
}

export const FINE_CELLS = 7000;
export const COARSE_CELLS = 450;

/** Checks the target on every cell of the ground that matters. */
export function computeCoverage(project: Project, maxCells = FINE_CELLS): Coverage {
  const { width, depth } = project.site;
  const cell = cellSize(width, depth, maxCells);
  const columns = Math.ceil(width / cell);
  const rows = Math.ceil(depth / cell);
  const values = new Uint8Array(columns * rows);
  const solids = project.blocks.map(toSolid);
  const viewers = project.cameras.map((camera) => createViewer(camera, project, solids));
  let counted = 0;
  let good = 0;
  let small = 0;

  for (let row = 0; row < rows; row++) {
    for (let column = 0; column < columns; column++) {
      const at = {
        x: Math.min((column + 0.5) * cell, width),
        y: Math.min((row + 0.5) * cell, depth),
      };
      const matters =
        project.zones.length === 0 ||
        project.zones.some(
          (z) => at.x >= z.x && at.x <= z.x + z.width && at.y >= z.y && at.y <= z.y + z.depth,
        );
      if (!matters || solids.some((solid) => covers(solid, at))) continue;
      counted++;
      let value: number = CELL.unseen;
      for (const viewer of viewers) {
        const { verdict } = measure(viewer, project.target, project.rules, at);
        if (verdict === 'good') {
          value = CELL.good;
          break;
        }
        if (verdict === 'small') value = CELL.small;
      }
      values[row * columns + column] = value;
      if (value === CELL.good) good++;
      else if (value === CELL.small) small++;
    }
  }
  const share = (n: number) => (counted === 0 ? 0 : n / counted);
  return { columns, rows, cell, values, counted, good: share(good), small: share(small) };
}
