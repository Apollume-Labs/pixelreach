// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';
import { closeUp } from '../../src/view/closeUp';
import { pictureSizes, shrink } from '../../src/view/FrameCamera';

const picture = (width: number, height: number, red: (x: number, y: number) => number) => {
  const image = new ImageData(width, height);
  for (let i = 0; i < width * height; i++) {
    image.data[i * 4] = red(i % width, Math.floor(i / width));
    image.data[i * 4 + 3] = 255;
  }
  return image;
};

describe('shrink', () => {
  it('averages whole blocks', () => {
    const small = shrink(
      picture(4, 2, (x) => (x < 2 ? 0 : 200)),
      2,
      1,
    );
    expect([small.data[0], small.data[4]]).toEqual([0, 200]);
  });

  it('shares a pixel that lies on the border', () => {
    // Three pixels into two: the middle one counts half on each side.
    const small = shrink(
      picture(3, 1, (x) => [0, 90, 180][x]!),
      2,
      1,
    );
    expect([small.data[0], small.data[4]]).toEqual([30, 150]);
  });
});

describe('pictureSizes', () => {
  it('keeps the recorded picture larger than the model gets', () => {
    const frame = { left: 0, top: 0, right: 3840, bottom: 2160 };
    expect(pictureSizes(frame, 0.5)).toEqual({
      camera: { width: 2560, height: 1440 },
      model: { width: 1920, height: 1080 },
    });
  });
});

describe('closeUp', () => {
  it('stays inside the frame', () => {
    const region = closeUp({ left: 0, top: 0, right: 50, bottom: 100 }, 3840, 2160);
    expect(region.left).toBe(0);
    expect(region.top).toBe(0);
    expect(region.bottom).toBeCloseTo(130);
  });
});
