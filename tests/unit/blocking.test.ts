import { describe, expect, it } from 'vitest';
import { blocks, covers, toSolid } from '../../src/core/blocking';
import { block } from './helpers';

describe('blocks', () => {
  const wall = toSolid(block());

  it('stops a line through the block', () => {
    expect(blocks(wall, [0, 10, 1], [20, 10, 1])).toBe(true);
  });

  it('lets lines pass beside, above and in front', () => {
    expect(blocks(wall, [0, 13, 1], [20, 13, 1])).toBe(false);
    expect(blocks(wall, [0, 10, 3.5], [20, 10, 3.5])).toBe(false);
    expect(blocks(wall, [0, 10, 1], [9, 10, 1])).toBe(false);
  });

  it('lets a line pass over the block when it comes down behind it', () => {
    // Drops from 6 m to 0 over 20 m: 3.15 m high at the near face, 2.85 m at the far face.
    expect(blocks(wall, [0, 10, 6], [20, 10, 0])).toBe(true);
    expect(blocks(wall, [0, 10, 8], [20, 10, 0])).toBe(false);
  });

  it('does not stop a line that only touches a face', () => {
    expect(blocks(wall, [9.5, 0, 1], [9.5, 20, 1])).toBe(false);
  });

  it('follows the rotation of the block', () => {
    const turned = toSolid(block({ angle: 90 }));
    expect(blocks(turned, [0, 11, 1], [20, 11, 1])).toBe(false);
    expect(blocks(wall, [0, 11, 1], [20, 11, 1])).toBe(true);
  });
});

describe('covers', () => {
  it('knows which ground is under a turned block', () => {
    const turned = toSolid(block({ angle: 90 }));
    expect(covers(turned, { x: 11.5, y: 10 })).toBe(true);
    expect(covers(turned, { x: 10, y: 11.5 })).toBe(false);
  });
});
