import { describe, expect, it } from 'vitest';
import { bestRun, createLens, modelRuns, project, verticalFov } from '../../src/core/optics';
import { camera } from './helpers';

describe('project', () => {
  it('puts a point straight ahead in the middle of the frame', () => {
    const p = project(createLens(camera()), [10, 10, 1]);
    expect(p.u).toBeCloseTo(500);
    expect(p.v).toBeCloseTo(500);
    expect(p.depth).toBeCloseTo(10);
  });

  it('puts +y on the left when the camera looks along +x, and higher points higher', () => {
    const p = project(createLens(camera()), [10, 11, 2]);
    expect(p.u).toBeCloseTo(450);
    expect(p.v).toBeCloseTo(450);
  });

  it('tilts towards the ground', () => {
    // At 45° down from 5 m, the middle of the frame meets the ground 5 m away.
    const p = project(createLens(camera({ height: 5, tilt: 45 })), [5, 10, 0]);
    expect(p.u).toBeCloseTo(500);
    expect(p.v).toBeCloseTo(500);
    expect(p.depth).toBeCloseTo(Math.SQRT2 * 5);
  });

  it('turns counterclockwise seen from above', () => {
    const p = project(createLens(camera({ y: 0, pan: 90 })), [1, 10, 1]);
    expect(p.u).toBeCloseTo(550);
  });

  it('gives points behind the camera a negative depth', () => {
    expect(project(createLens(camera({ x: 5 })), [0, 10, 1]).depth).toBeLessThan(0);
  });
});

describe('verticalFov', () => {
  it('matches the known value for a 90° lens at 16:9', () => {
    expect(verticalFov(camera({ pixelsWide: 1920, pixelsHigh: 1080 }))).toBeCloseTo(58.72, 2);
  });
});

describe('modelRuns', () => {
  it('shrinks the longest side to the model input', () => {
    const runs = modelRuns({ input: 640, tilesX: 1, tilesY: 1 }, 3840, 2160);
    expect(runs).toHaveLength(1);
    expect(runs[0]!.scale).toBeCloseTo(1 / 6);
  });

  it('never counts enlarging as detail', () => {
    expect(modelRuns({ input: 1280, tilesX: 1, tilesY: 1 }, 640, 480)[0]!.scale).toBe(1);
  });

  it('covers the frame with overlapping tiles and adds the whole frame', () => {
    const runs = modelRuns({ input: 640, tilesX: 3, tilesY: 2 }, 3840, 2160);
    expect(runs).toHaveLength(7);
    const tiles = runs.slice(1);
    expect(Math.min(...tiles.map((r) => r.region.left))).toBe(0);
    expect(Math.max(...tiles.map((r) => r.region.right))).toBeCloseTo(3840);
    expect(Math.max(...tiles.map((r) => r.region.bottom))).toBeCloseTo(2160);
    const [first, second] = tiles;
    const tileWide = first!.region.right - first!.region.left;
    expect(first!.region.right - second!.region.left).toBeCloseTo(tileWide * 0.2);
  });
});

describe('bestRun', () => {
  const runs = modelRuns({ input: 640, tilesX: 2, tilesY: 1 }, 1800, 800);

  it('uses a tile when one holds the box whole', () => {
    expect(bestRun(runs, { left: 100, right: 200, top: 0, bottom: 100 })).toBe(runs[1]);
  });

  it('falls back to the whole frame when every tile cuts the box', () => {
    expect(bestRun(runs, { left: 500, right: 1300, top: 0, bottom: 100 })).toBe(runs[0]);
  });
});
