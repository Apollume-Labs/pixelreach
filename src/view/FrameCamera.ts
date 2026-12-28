import { Color, PerspectiveCamera, WebGLRenderer } from 'three';
import { createLens, type Rect, verticalFov } from '../core/optics';
import type { Camera, Project } from '../core/types';
import { DAYLIGHT } from './looks';
import { SiteModel } from './SiteModel';
import { toScene } from './solids';

const SKY = new Color('#c3ced6');
/** The largest recorded picture that is drawn, in pixels along one side. */
const MAX_SIDE = 2560;

export interface FramePicture {
  /** The region as the camera records it. */
  camera: ImageData;
  /** The same region after shrinking to the model input. */
  model: ImageData;
}

/** Shrinks a picture by averaging all the area that falls into each new pixel. */
export function shrink(source: ImageData, width: number, height: number): ImageData {
  const weights = (from: number, to: number) =>
    Array.from({ length: to }, (_, i) => {
      const start = (i * from) / to;
      const end = ((i + 1) * from) / to;
      const parts: [index: number, weight: number][] = [];
      for (let s = Math.floor(start); s < Math.min(from, Math.ceil(end - 1e-9)); s++) {
        parts.push([s, (Math.min(end, s + 1) - Math.max(start, s)) / (end - start)]);
      }
      return parts;
    });
  const columns = weights(source.width, width);
  const rows = weights(source.height, height);
  // First across, then down.
  const narrow = new Float32Array(width * source.height * 3);
  for (let y = 0; y < source.height; y++) {
    columns.forEach((parts, x) => {
      const out = (y * width + x) * 3;
      for (const [s, weight] of parts) {
        const i = (y * source.width + s) * 4;
        for (let c = 0; c < 3; c++) narrow[out + c]! += source.data[i + c]! * weight;
      }
    });
  }
  const result = new ImageData(width, height);
  rows.forEach((parts, y) => {
    for (let x = 0; x < width; x++) {
      const out = (y * width + x) * 4;
      for (let c = 0; c < 3; c++) {
        let sum = 0;
        for (const [s, weight] of parts) sum += narrow[(s * width + x) * 3 + c]! * weight;
        result.data[out + c] = sum;
      }
      result.data[out + 3] = 255;
    }
  });
  return result;
}

export interface Size {
  width: number;
  height: number;
}

/** Pixels in the recorded picture, at most MAX_SIDE, and in the one that the model gets. */
export function pictureSizes(region: Rect, scale: number): { camera: Size; model: Size } {
  const wide = region.right - region.left;
  const high = region.bottom - region.top;
  const at = (factor: number): Size => ({
    width: Math.max(1, Math.round(wide * factor)),
    height: Math.max(1, Math.round(high * factor)),
  });
  return {
    camera: at(Math.max(scale, Math.min(1, MAX_SIDE / Math.max(wide, high)))),
    model: at(scale),
  };
}

/** Draws the site in daylight through one of its cameras. */
export class FrameCamera {
  readonly #renderer = new WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  readonly #eye = new PerspectiveCamera(50, 1, 0.2, 3000);
  readonly #model = new SiteModel(DAYLIGHT);
  readonly #copy = document.createElement('canvas');

  constructor() {
    this.#renderer.setPixelRatio(1);
    this.#renderer.shadowMap.enabled = true;
    this.#model.scene.background = SKY;
  }

  setProject(project: Project, turned: boolean): void {
    this.#model.setProject(project, null, turned);
  }

  draw(camera: Camera, region: Rect, scale: number): FramePicture {
    const size = pictureSizes(region, scale);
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

    this.#renderer.setSize(size.camera.width, size.camera.height, false);
    this.#renderer.render(this.#model.scene, eye);

    this.#copy.width = size.camera.width;
    this.#copy.height = size.camera.height;
    const context = this.#copy.getContext('2d', { willReadFrequently: true })!;
    context.drawImage(this.#renderer.domElement, 0, 0);
    const picture = context.getImageData(0, 0, this.#copy.width, this.#copy.height);
    return { camera: picture, model: shrink(picture, size.model.width, size.model.height) };
  }

  destroy(): void {
    this.#model.destroy();
    this.#renderer.dispose();
  }
}
