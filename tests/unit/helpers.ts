import { TARGETS } from '../../src/core/targets';
import type { Block, Camera, Project } from '../../src/core/types';

/** 90° lens on a 1000 px wide sensor, so the focal length is exactly 500 px. */
export const camera = (patch: Partial<Camera> = {}): Camera => ({
  id: 'camera-1',
  name: 'Camera 1',
  x: 0,
  y: 10,
  height: 1,
  pan: 0,
  tilt: 0,
  fov: 90,
  pixelsWide: 1000,
  pixelsHigh: 1000,
  exposure: 0.01,
  ...patch,
});

export const block = (patch: Partial<Block> = {}): Block => ({
  id: 'block-1',
  name: 'Block 1',
  x: 10,
  y: 10,
  width: 1,
  depth: 4,
  height: 3,
  angle: 0,
  ...patch,
});

export const project = (patch: Partial<Project> = {}): Project => ({
  format: 'pixelreach',
  version: 1,
  name: 'Test site',
  site: { width: 40, depth: 20 },
  target: { ...TARGETS.person, length: 1, width: 1, height: 2 },
  model: { input: 1000, tilesX: 1, tilesY: 1 },
  rules: { minPixels: 32, minShare: 0.6 },
  cameras: [camera()],
  blocks: [],
  zones: [],
  probe: { x: 10, y: 10 },
  ...patch,
});
