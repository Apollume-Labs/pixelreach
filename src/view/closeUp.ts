import type { Rect } from '../core/optics';
import { clamp } from '../core/vec';

export const PICTURE_ASPECT = 16 / 10;
const ROOM = 1.3;
const SMALLEST = 48;

/** The part of the frame around a box, in the shape of the picture and inside the frame. */
export function closeUp(box: Rect, wide: number, high: number): Rect {
  const boxWide = box.right - box.left;
  const boxHigh = box.bottom - box.top;
  let height = Math.max(boxHigh * ROOM, (boxWide * ROOM) / PICTURE_ASPECT, SMALLEST);
  height = Math.min(height, high, wide / PICTURE_ASPECT);
  const width = height * PICTURE_ASPECT;
  const left = clamp((box.left + box.right - width) / 2, 0, wide - width);
  const top = clamp((box.top + box.bottom - height) / 2, 0, high - height);
  return { left, top, right: left + width, bottom: top + height };
}
