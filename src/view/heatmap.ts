import { CanvasTexture, SRGBColorSpace } from 'three';
import { CELL, type Coverage } from '../core/coverage';
import { COLORS } from './objects';

const PIXELS_PER_CELL = 8;

/** Paints the coverage as one tile per cell. The canvas covers exactly the site. */
export function paintHeatmap(
  canvas: HTMLCanvasElement,
  coverage: Coverage,
  site: { width: number; depth: number },
): void {
  const scale = PIXELS_PER_CELL / coverage.cell;
  canvas.width = Math.round(site.width * scale);
  canvas.height = Math.round(site.depth * scale);
  const context = canvas.getContext('2d')!;
  for (let row = 0; row < coverage.rows; row++) {
    for (let column = 0; column < coverage.columns; column++) {
      const value = coverage.values[row * coverage.columns + column];
      if (value !== CELL.good && value !== CELL.small) continue;
      context.fillStyle = value === CELL.good ? COLORS.good : COLORS.small;
      context.fillRect(
        column * PIXELS_PER_CELL,
        canvas.height - (row + 1) * PIXELS_PER_CELL,
        PIXELS_PER_CELL - 1,
        PIXELS_PER_CELL - 1,
      );
    }
  }
}

export function createHeatmapTexture(canvas: HTMLCanvasElement): CanvasTexture {
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}
