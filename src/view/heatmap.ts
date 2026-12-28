import { CanvasTexture, Mesh, MeshBasicMaterial, PlaneGeometry, SRGBColorSpace } from 'three';
import { CELL, type Patch } from '../core/coverage';
import { COLORS, toScene } from './objects';

const PIXELS_PER_CELL = 8;
const HEIGHT = 0.02;

/** Paints one patch of ground, with a tile for every cell that is seen. */
export function createHeatmap(patch: Patch): Mesh<PlaneGeometry, MeshBasicMaterial> {
  const canvas = document.createElement('canvas');
  canvas.width = patch.columns * PIXELS_PER_CELL;
  canvas.height = patch.rows * PIXELS_PER_CELL;
  const context = canvas.getContext('2d')!;
  patch.values.forEach((value, i) => {
    if (value !== CELL.good && value !== CELL.small) return;
    const column = i % patch.columns;
    const row = Math.floor(i / patch.columns);
    context.fillStyle = value === CELL.good ? COLORS.good : COLORS.small;
    context.fillRect(
      column * PIXELS_PER_CELL,
      canvas.height - (row + 1) * PIXELS_PER_CELL,
      PIXELS_PER_CELL - 1,
      PIXELS_PER_CELL - 1,
    );
  });
  const map = new CanvasTexture(canvas);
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
