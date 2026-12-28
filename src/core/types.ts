/**
 * The project file. Lengths are metres, angles are degrees.
 *
 * Site coordinates: x runs along the width, y along the depth, z is up. The origin is one
 * corner of the site at ground level.
 */
export const FORMAT = 'pixelreach' as const;
export const FORMAT_VERSION = 1 as const;

export interface Point {
  x: number;
  y: number;
}

export interface Camera extends Point {
  id: string;
  name: string;
  /** Height of the lens above the ground. */
  height: number;
  /** Direction seen from above: 0 looks along +x, 90 along +y. */
  pan: number;
  /** Degrees below the horizon. */
  tilt: number;
  /** Horizontal field of view. */
  fov: number;
  /** Sensor output in pixels. */
  pixelsWide: number;
  pixelsHigh: number;
  /** Exposure time in seconds. */
  exposure: number;
}

/** A solid box standing on the ground that hides what is behind it. */
export interface Block extends Point {
  id: string;
  name: string;
  /** x and y are the centre of the footprint. */
  width: number;
  depth: number;
  height: number;
  /** Rotation of the footprint seen from above. */
  angle: number;
}

/** A rectangle of ground that matters. x and y are the corner nearest the origin. */
export interface Zone extends Point {
  id: string;
  name: string;
  width: number;
  depth: number;
}

export interface Target {
  kind: TargetKind;
  /** Extent along the direction the target faces. */
  length: number;
  width: number;
  height: number;
  /** Metres per second, used for motion blur only. */
  speed: number;
}

export type TargetKind = 'person' | 'car' | 'truck' | 'bicycle' | 'parcel' | 'custom';

export interface Model {
  /** Longest side of the square input the detector is given. */
  input: number;
  tilesX: number;
  tilesY: number;
}

export interface Rules {
  /** Smallest object size at the model input, as the square root of the box area. */
  minPixels: number;
  /** Share of the object that must be in frame and not hidden, from 0 to 1. */
  minShare: number;
}

export interface Project {
  format: typeof FORMAT;
  version: typeof FORMAT_VERSION;
  name: string;
  site: { width: number; depth: number };
  target: Target;
  model: Model;
  rules: Rules;
  cameras: Camera[];
  blocks: Block[];
  zones: Zone[];
  /** Where the sample target stands. */
  probe: Point;
}
