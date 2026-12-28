import { describe, expect, it } from 'vitest';
import { CELL, cellSize, computeCoverage } from '../../src/core/coverage';
import { applyChange, suggest, workloadOf } from '../../src/core/suggest';
import { SCENES } from '../../src/scenes';
import { block, camera, project } from './helpers';

describe('computeCoverage', () => {
  it('uses the finest cells that fit the budget', () => {
    expect(cellSize(48, 32, 7000)).toBe(0.5);
    expect(cellSize(300, 300, 7000)).toBe(5);
  });

  it('sees nothing without cameras', () => {
    const result = computeCoverage(project({ cameras: [] }));
    expect(result.good).toBe(0);
    expect(result.counted).toBeCloseTo(40 * 20);
  });

  it('counts only marked areas, without the ground under blocks', () => {
    const zone = { id: 'z', name: 'Area', x: 8, y: 8, width: 4, depth: 4 };
    const result = computeCoverage(project({ zones: [zone], blocks: [block({ depth: 2 })] }));
    expect(result.counted).toBeCloseTo(4 * 4 - 1 * 2);
  });

  it('leaves a shadow behind a block', () => {
    const result = computeCoverage(project({ blocks: [block()] }));
    const { values, columns, rows, width, depth } = result.patches[0]!;
    const at = (x: number, y: number) =>
      values[Math.floor((y / depth) * rows) * columns + Math.floor((x / width) * columns)];
    expect(at(14, 10)).toBe(CELL.unseen);
    expect(at(7, 10)).toBe(CELL.good);
  });

  it('covers a site whose sides are not a whole number of cells', () => {
    const result = computeCoverage(project({ site: { width: 33.3, depth: 7.7 }, cameras: [] }));
    expect(result.counted).toBeCloseTo(33.3 * 7.7);
  });

  it('checks a small area on a very large site', () => {
    const zone = { id: 'z', name: 'Gate', x: 103, y: 103, width: 4, depth: 4 };
    const result = computeCoverage(
      project({
        site: { width: 300, depth: 300 },
        zones: [zone],
        cameras: [camera({ x: 95, y: 105 })],
      }),
    );
    expect(result.counted).toBeCloseTo(16);
    expect(result.good).toBe(1);
  });

  it('counts ground in two areas once', () => {
    const zone = { name: 'Area', x: 10, y: 5, width: 8, depth: 8 };
    const zones = [
      { ...zone, id: 'a' },
      { ...zone, id: 'b', x: 14 },
    ];
    expect(computeCoverage(project({ zones })).counted).toBeCloseTo(12 * 8);
  });

  it('never gets worse with another camera', () => {
    const one = computeCoverage(project());
    const two = computeCoverage(
      project({ cameras: [camera(), camera({ id: 'b', x: 40, pan: 180 })] }),
    );
    expect(two.good).toBeGreaterThan(one.good);
  });
});

describe('suggest', () => {
  it.each(SCENES.map((s) => [s.name, s] as const))('keeps its promises for %s', (_, scene) => {
    const now = computeCoverage(scene).good;
    const list = suggest(scene, scene.cameras[0]!.id);
    expect(list.length).toBeGreaterThan(0);
    for (const suggestion of list) {
      const after = applyChange(scene, suggestion.change);
      expect(suggestion.before).toBe(now);
      expect(suggestion.good).toBeGreaterThan(now);
      expect(computeCoverage(after).good).toBe(suggestion.good);
      expect(workloadOf(after.model, after.cameras)).toBeCloseTo(
        suggestion.workload * workloadOf(scene.model, scene.cameras),
      );
    }
    expect(list.map((s) => s.good)).toEqual(list.map((s) => s.good).sort((a, b) => b - a));
  });

  it('finds the change that helps a narrow area', () => {
    const zone = { id: 'z', name: 'Strip', x: 22, y: 2.1, width: 6, depth: 0.8 };
    const list = suggest({ ...SCENES[0]!, zones: [zone] }, 'camera-1');
    expect(list[0]!.good).toBe(1);
  });

  it('proposes a first camera for an empty site', () => {
    const list = suggest(project({ cameras: [] }), null);
    expect(list.map((s) => s.change.kind)).toEqual(['camera']);
  });

  it('does not raise the input above what the camera records', () => {
    const list = suggest(project(), 'camera-1');
    expect(list.some((s) => s.change.kind === 'input')).toBe(false);
  });
});
