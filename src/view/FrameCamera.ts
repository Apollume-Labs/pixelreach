import { Color, PerspectiveCamera, type Scene, WebGLRenderer } from 'three';
import { createLens, type Rect, verticalFov } from '../core/optics';
import type { Camera } from '../core/types';
import { LAYER, toScene } from './objects';

const SKY = new Color('#c3ced6');
/** The largest picture that is drawn, in pixels along one side. */
const MAX_SIDE = 1600;

export interface FramePicture {
  /** The region as the camera records it. */
  camera: ImageData;
  /** The same region after shrinking to the model input. */
  model: ImageData;
}

/** Averages every block of factor by factor pixels into one. */
export function shrink(source: ImageData, factor: number): ImageData {
  const width = source.width / factor;
  const height = source.height / factor;
  const result = new ImageData(width, height);
  const area = factor * factor;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      let r = 0;
      let g = 0;
      let b = 0;
      for (let sy = y * factor; sy < (y + 1) * factor; sy++) {
        for (let sx = x * factor; sx < (x + 1) * factor; sx++) {
          const i = (sy * source.width + sx) * 4;
          r += source.data[i]!;
          g += source.data[i + 1]!;
          b += source.data[i + 2]!;
        }
      }
      const o = (y * width + x) * 4;
      result.data[o] = r / area;
      result.data[o + 1] = g / area;
      result.data[o + 2] = b / area;
      result.data[o + 3] = 255;
    }
  }
  return result;
}

/** Sizes for a region: model pixels, and how many drawn pixels are averaged into each. */
export function pictureSize(region: Rect, scale: number) {
  const width = Math.max(1, Math.round((region.right - region.left) * scale));
  const height = Math.max(1, Math.round((region.bottom - region.top) * scale));
  const factor = Math.max(
    1,
    Math.min(Math.round(1 / scale), Math.floor(MAX_SIDE / Math.max(width, height))),
  );
  return { width, height, factor };
}

/** Draws the site through one of its cameras. */
export class FrameCamera {
  readonly #renderer = new WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  readonly #eye = new PerspectiveCamera(50, 1, 0.2, 3000);
  readonly #copy = document.createElement('canvas');

  constructor() {
    this.#renderer.setPixelRatio(1);
    this.#renderer.shadowMap.enabled = true;
    this.#eye.layers.enable(LAYER.cameraOnly);
  }

  draw(scene: Scene, camera: Camera, region: Rect, scale: number): FramePicture {
    const { width, height, factor } = pictureSize(region, scale);
    const lens = createLens(camera);
    const eye = this.#eye;
    eye.fov = verticalFov(camera);
    eye.aspect = camera.pixelsWide / camera.pixelsHigh;
    eye.setViewOffset(
      camera.pixelsWide,
      camera.pixelsHigh,
      region.left,
      region.top,
      region.right - region.left,
      region.bottom - region.top,
    );
    eye.up.copy(toScene(...lens.up));
    eye.position.copy(toScene(...lens.position));
    eye.lookAt(eye.position.clone().add(toScene(...lens.forward)));

    const before = scene.background;
    scene.background = SKY;
    this.#renderer.setSize(width * factor, height * factor, false);
    this.#renderer.render(scene, eye);
    scene.background = before;

    this.#copy.width = width * factor;
    this.#copy.height = height * factor;
    const context = this.#copy.getContext('2d', { willReadFrequently: true })!;
    context.drawImage(this.#renderer.domElement, 0, 0);
    const picture = context.getImageData(0, 0, this.#copy.width, this.#copy.height);
    return { camera: picture, model: shrink(picture, factor) };
  }

  destroy(): void {
    this.#renderer.dispose();
  }
}
