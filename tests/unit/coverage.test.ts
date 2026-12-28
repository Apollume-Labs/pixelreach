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
    expect(result.counted).toBe(result.columns * result.rows);
  });

  it('counts only marked areas, without the ground under blocks', () => {
    const zone = { id: 'z', name: 'Area', x: 8, y: 8, width: 4, depth: 4 };
    const result = computeCoverage(project({ zones: [zone], blocks: [block({ depth: 2 })] }));
    expect(result.counted * result.cell ** 2).toBeCloseTo(4 * 4 - 1 * 2);
  });

  it('leaves a shadow behind a block', () => {
    const result = computeCoverage(project({ blocks: [block()] }));
    const at = (x: number, y: number) =>
      result.values[Math.floor(y / result.cell) * result.columns + Math.floor(x / result.cell)];
    expect(at(14, 10)).toBe(CELL.unseen);
    expect(at(7, 10)).toBe(CELL.good);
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
      expect(suggestion.good).toBeGreaterThan(now);
      expect(computeCoverage(after).good).toBe(suggestion.good);
      expect(workloadOf(after.model, after.cameras)).toBeCloseTo(
        suggestion.workload * workloadOf(scene.model, scene.cameras),
      );
    }
    expect(list.map((s) => s.good)).toEqual(list.map((s) => s.good).sort((a, b) => b - a));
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
