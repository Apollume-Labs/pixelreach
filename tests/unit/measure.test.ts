import { describe, expect, it } from 'vitest';
import { createViewer, measure, measureBest, measureProbe } from '../../src/core/measure';
import type { Project } from '../../src/core/types';
import { block, camera, project } from './helpers';

const look = (p: Project, at = p.probe) =>
  measure(createViewer(p.cameras[0]!, p), p.target, p.rules, at);

describe('measure', () => {
  it('matches a size worked out by hand', () => {
    // Nearest face 9.5 m away: 1 m wide and 2 m high at 500 px focal length.
    const found = look(project());
    expect(found.box!.right - found.box!.left).toBeCloseTo(500 / 9.5);
    expect(found.box!.bottom - found.box!.top).toBeCloseTo(1000 / 9.5);
    expect(found.cameraPixels).toBeCloseTo(Math.sqrt((500 * 1000) / 9.5 ** 2));
    expect(found.verdict).toBe('good');
    expect(found.share).toBe(1);
  });

  it('shrinks with the model input', () => {
    const found = look(project({ model: { input: 250, tilesX: 1, tilesY: 1 } }));
    expect(found.modelPixels).toBeCloseTo(found.cameraPixels / 4);
    expect(found.verdict).toBe('small');
  });

  it('calls less than half the minimum tiny', () => {
    expect(look(project({ rules: { minPixels: 200, minShare: 0.6 } })).verdict).toBe('tiny');
  });

  it('says hidden behind a wall and outside behind the camera', () => {
    expect(look(project({ blocks: [block({ x: 5 })] })).verdict).toBe('hidden');
    expect(look(project({ cameras: [camera({ pan: 180, x: 5 })] })).verdict).toBe('outside');
  });

  it('counts the part above a low wall', () => {
    // From 1 m high, a 0.9 m wall halfway hides the lowest third only.
    const found = look(project({ blocks: [block({ x: 5, height: 0.9 })] }));
    expect(found.share).toBeCloseTo(6 / 9);
    expect(found.verdict).toBe('good');
  });

  it('takes the worse of two directions for a long target', () => {
    const target = { ...project().target, length: 6 };
    const found = look(project({ target }));
    // Seen from the front it is 1 m wide with its nose 7 m away.
    expect(found.box!.right - found.box!.left).toBeCloseTo(500 / 7);
    expect(found.turned).toBe(false);
  });

  it('measures a truck that reaches behind the camera', () => {
    const target = { kind: 'truck' as const, length: 12, width: 2.5, height: 3.8, speed: 4 };
    const eye = camera({ height: 5, tilt: 20, pixelsWide: 3840, pixelsHigh: 2160 });
    const found = look(project({ target, cameras: [eye] }), { x: 5, y: 10 });
    expect(found.verdict).not.toBe('outside');
    expect(found.box!.bottom).toBe(2160);
  });

  it('works out motion blur and the shutter that avoids it', () => {
    const target = { ...project().target, speed: 2 };
    const found = look(project({ target }));
    // 50 px per metre at 10 m, 2 m/s, 1/100 s.
    expect(found.blurPixels).toBeCloseTo(1);
    expect(found.sharpExposure).toBeCloseTo(0.01);
  });

  it('reports a target right below the camera without failing', () => {
    const found = look(project({ cameras: [camera({ x: 10, height: 5, tilt: 89 })] }));
    expect(found.lookDown).toBeCloseTo(90);
    expect(Number.isFinite(found.modelPixels)).toBe(true);
  });
});

describe('measureBest', () => {
  it('picks the camera that sees the point best', () => {
    const near = camera({ id: 'near', x: 6 });
    const wrongWay = camera({ id: 'wrong', x: 8, pan: 180 });
    expect(
      measureBest(project({ cameras: [wrongWay, camera(), near] }), { x: 12, y: 10 })!.camera.id,
    ).toBe('near');
  });

  it('uses the chosen camera, or the best one without a choice', () => {
    const cameras = [camera({ id: 'far' }), camera({ id: 'near', x: 6 })];
    expect(measureProbe(project({ cameras }), 'far')!.camera.id).toBe('far');
    expect(measureProbe(project({ cameras }), null)!.camera.id).toBe('near');
  });

  it('returns null without cameras', () => {
    expect(measureBest(project({ cameras: [] }), { x: 1, y: 1 })).toBeNull();
  });
});
