import { TARGETS } from '../core/targets';
import { type Block, type Camera, FORMAT, FORMAT_VERSION, type Project } from '../core/types';

const base = {
  format: FORMAT,
  version: FORMAT_VERSION,
  model: { input: 640, tilesX: 1, tilesY: 1 },
  rules: { minPixels: 32, minShare: 0.6 },
} as const;

const uhd = { pixelsWide: 3840, pixelsHigh: 2160, exposure: 1 / 100 };

const camera = (n: number, rest: Omit<Camera, 'id' | 'name' | keyof typeof uhd>): Camera => ({
  id: `camera-${n}`,
  name: `Camera ${n}`,
  ...uhd,
  ...rest,
});

const block = (n: number, name: string, rest: Omit<Block, 'id' | 'name' | 'angle'>): Block => ({
  id: `block-${n}`,
  name,
  angle: 0,
  ...rest,
});

const yard: Project = {
  ...base,
  name: 'Loading yard',
  site: { width: 48, depth: 32 },
  target: TARGETS.person,
  cameras: [camera(1, { x: 24, y: 25.8, height: 5, pan: 266, tilt: 20, fov: 92 })],
  blocks: [
    block(1, 'Warehouse', { x: 24, y: 29, width: 48, depth: 6, height: 8 }),
    block(2, 'Trailer 1', { x: 14, y: 15.3, width: 12, depth: 2.6, height: 2.9 }),
    block(3, 'Trailer 2', { x: 36, y: 9.3, width: 12, depth: 2.6, height: 2.9 }),
    block(4, 'Trailer 3', { x: 36, y: 12.5, width: 12, depth: 2.6, height: 2.9 }),
    block(5, 'Container', { x: 9, y: 4.3, width: 6, depth: 2.5, height: 2.6 }),
  ],
  zones: [],
  probe: { x: 26, y: 12 },
};

const shop: Project = {
  ...base,
  name: 'Shop floor',
  site: { width: 18, depth: 12 },
  target: TARGETS.person,
  cameras: [camera(1, { x: 0.3, y: 11.7, height: 3, pan: 325, tilt: 24, fov: 95 })],
  blocks: [
    ...[3.5, 6.2, 8.9].map((y, i) =>
      block(i + 1, `Shelf ${i + 1}`, { x: 8, y, width: 8, depth: 0.9, height: 1.8 }),
    ),
    block(4, 'Counter', { x: 15.6, y: 9.4, width: 3, depth: 0.8, height: 1.1 }),
    block(5, 'Pillar', { x: 13.4, y: 6.2, width: 0.5, depth: 0.5, height: 3.2 }),
  ],
  zones: [],
  probe: { x: 14.6, y: 4.2 },
};

const carPark: Project = {
  ...base,
  name: 'Car park',
  site: { width: 70, depth: 44 },
  target: TARGETS.car,
  cameras: [
    camera(1, { x: 1, y: 22, height: 8, pan: 0, tilt: 20, fov: 85 }),
    camera(2, { x: 69, y: 43, height: 8, pan: 216, tilt: 18, fov: 70 }),
  ],
  blocks: [
    block(1, 'Office', { x: 58, y: 6, width: 22, depth: 10, height: 7 }),
    block(2, 'Pay kiosk', { x: 9, y: 34, width: 3, depth: 3, height: 2.8 }),
  ],
  zones: [
    { id: 'zone-1', name: 'Entrance', x: 2, y: 14, width: 12, depth: 16 },
    { id: 'zone-2', name: 'Bays', x: 18, y: 15, width: 46, depth: 24 },
  ],
  probe: { x: 40, y: 24 },
};

export const SCENES: readonly Project[] = [yard, shop, carPark];

export const emptyScene = (): Project => ({
  ...base,
  name: 'New site',
  site: { width: 30, depth: 20 },
  target: TARGETS.person,
  cameras: [camera(1, { x: 0.5, y: 0.5, height: 4, pan: 34, tilt: 18, fov: 90 })],
  blocks: [],
  zones: [],
  probe: { x: 15, y: 10 },
});
