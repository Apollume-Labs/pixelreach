import {
  CanvasTexture,
  LinearFilter,
  LinearMipmapLinearFilter,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  SRGBColorSpace,
} from 'three';
import { CELL, type Patch } from '../core/coverage';
import type { Look } from './looks';
import { toScene } from './solids';

const HEIGHT = 0.02;

/**
 * The same tiles in five sizes, in pixels, for near to far. A full tile is where the model sees
 * well, a smaller one where it often misses. From far away both fill their cell, or the dark gaps
 * between them would swallow the colour.
 */
const LEVELS = [
  { cell: 16, good: 14, small: 9 },
  { cell: 8, good: 7, small: 5 },
  { cell: 4, good: 3, small: 3 },
  { cell: 2, good: 2, small: 2 },
  { cell: 1, good: 1, small: 1 },
] as const;

function paint(patch: Patch, look: Look, level: (typeof LEVELS)[number]): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = patch.columns * level.cell;
  canvas.height = patch.rows * level.cell;
  const context = canvas.getContext('2d')!;
  patch.values.forEach((value, i) => {
    if (value !== CELL.good && value !== CELL.small) return;
    const column = i % patch.columns;
    const row = Math.floor(i / patch.columns);
    const size = value === CELL.good ? level.good : level.small;
    const margin = Math.floor((level.good - size) / 2);
    context.fillStyle = value === CELL.good ? look.good : look.small;
    context.fillRect(
      column * level.cell + margin,
      canvas.height - (row + 1) * level.cell + margin,
      size,
      size,
    );
  });
  return canvas;
}

/** Paints one patch of ground, with a tile for every cell that is seen. */
export function createHeatmap(patch: Patch, look: Look): Mesh<PlaneGeometry, MeshBasicMaterial> {
  const pictures = LEVELS.map((level) => paint(patch, look, level));
  const map = new CanvasTexture(pictures[0]);
  map.mipmaps = pictures;
  map.generateMipmaps = false;
  map.minFilter = LinearMipmapLinearFilter;
  map.magFilter = LinearFilter;
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 8;
  const mesh = new Mesh(
    new PlaneGeometry(patch.width, patch.depth),
    new MeshBasicMaterial({ map, transparent: true, depthWrite: false, toneMapped: false }),
  );
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.copy(toScene(patch.x + patch.width / 2, patch.y + patch.depth / 2, HEIGHT));
  return mesh;
}
