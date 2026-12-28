import type { Block, Point } from './types';
import { DEG, type Vec3 } from './vec';

/** A block with its rotation worked out once. */
export interface Solid {
  x: number;
  y: number;
  halfWidth: number;
  halfDepth: number;
  height: number;
  cos: number;
  sin: number;
}

export const toSolid = (block: Block): Solid => ({
  x: block.x,
  y: block.y,
  halfWidth: block.width / 2,
  halfDepth: block.depth / 2,
  height: block.height,
  cos: Math.cos(block.angle * DEG),
  sin: Math.sin(block.angle * DEG),
});

const EPSILON = 1e-7;

/** True when the straight line from a to b passes through the inside of the solid. */
export function blocks(solid: Solid, a: Vec3, b: Vec3): boolean {
  const ax = a[0] - solid.x;
  const ay = a[1] - solid.y;
  const bx = b[0] - solid.x;
  const by = b[1] - solid.y;
  // Into the block's own axes.
  const from = [ax * solid.cos + ay * solid.sin, ay * solid.cos - ax * solid.sin, a[2]] as const;
  const to = [bx * solid.cos + by * solid.sin, by * solid.cos - bx * solid.sin, b[2]] as const;
  const low = [-solid.halfWidth, -solid.halfDepth, 0] as const;
  const high = [solid.halfWidth, solid.halfDepth, solid.height] as const;

  let enter = 0;
  let leave = 1;
  for (let axis = 0; axis < 3; axis++) {
    const start = from[axis]!;
    const delta = to[axis]! - start;
    if (Math.abs(delta) < EPSILON) {
      if (start <= low[axis]! + EPSILON || start >= high[axis]! - EPSILON) return false;
      continue;
    }
    const t1 = (low[axis]! - start) / delta;
    const t2 = (high[axis]! - start) / delta;
    enter = Math.max(enter, Math.min(t1, t2));
    leave = Math.min(leave, Math.max(t1, t2));
    if (leave - enter <= EPSILON) return false;
  }
  return true;
}

export const isBlocked = (solids: readonly Solid[], a: Vec3, b: Vec3): boolean =>
  solids.some((solid) => blocks(solid, a, b));

/** True when the ground point is under the solid. */
export function covers(solid: Solid, point: Point): boolean {
  const dx = point.x - solid.x;
  const dy = point.y - solid.y;
  return (
    Math.abs(dx * solid.cos + dy * solid.sin) < solid.halfWidth &&
    Math.abs(dy * solid.cos - dx * solid.sin) < solid.halfDepth
  );
}
