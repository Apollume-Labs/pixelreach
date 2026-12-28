import { TARGET_KINDS } from './targets';
import {
  type Block,
  type Camera,
  FORMAT,
  FORMAT_VERSION,
  type Project,
  type TargetKind,
  type Zone,
} from './types';
import { clamp, wrapDegrees } from './vec';

export const MAX_CAMERAS = 16;
export const MAX_BLOCKS = 100;
export const MAX_ZONES = 20;

/** Limits for every number in a project file. The planner's controls use the same ones. */
export const LIMITS = {
  siteWidth: [4, 300],
  siteDepth: [4, 300],
  cameraHeight: [0.5, 30],
  tilt: [0, 89],
  fov: [5, 130],
  pixelsWide: [160, 15360],
  pixelsHigh: [120, 8640],
  exposure: [1 / 10000, 1],
  blockSide: [0.1, 300],
  blockHeight: [0.1, 60],
  zoneSide: [0.5, 300],
  targetSide: [0.05, 30],
  speed: [0, 60],
  input: [128, 4096],
  tiles: [1, 8],
  minPixels: [4, 512],
  minShare: [0.1, 1],
} as const satisfies Record<string, readonly [number, number]>;

/** Raised when a file or link can't be read. The message is shown to the person as it is. */
export class ProjectError extends Error {
  override name = 'ProjectError';
}

type Fields = Record<string, unknown>;

function fields(value: unknown, where: string): Fields {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new ProjectError(`This file is damaged: ${where} is missing or has the wrong form.`);
  }
  return value as Fields;
}

function number(source: Fields, key: string, where: string, limit?: readonly [number, number]) {
  const value = source[key];
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new ProjectError(`This file is damaged: ${where} needs a number for "${key}".`);
  }
  if (limit && (value < limit[0] || value > limit[1])) {
    throw new ProjectError(
      `This file can't be used: "${key}" in ${where} is ${value}, outside ${limit[0]} to ${limit[1]}.`,
    );
  }
  return value;
}

function whole(source: Fields, key: string, where: string, limit: readonly [number, number]) {
  const value = number(source, key, where, limit);
  if (!Number.isInteger(value)) {
    throw new ProjectError(`This file is damaged: "${key}" in ${where} must be a whole number.`);
  }
  return value;
}

function text(source: Fields, key: string, where: string, maxLength = 80): string {
  const value = source[key];
  if (typeof value !== 'string' || value.trim() === '') {
    throw new ProjectError(`This file is damaged: ${where} needs text for "${key}".`);
  }
  return value.trim().slice(0, maxLength);
}

function list<T extends { id: string }>(
  source: Fields,
  key: string,
  max: number,
  read: (item: Fields, where: string) => T,
): T[] {
  const value = source[key];
  if (!Array.isArray(value)) {
    throw new ProjectError(`This file is damaged: the list of ${key} is missing.`);
  }
  if (value.length > max) {
    throw new ProjectError(`This file has ${value.length} ${key}. The most allowed is ${max}.`);
  }
  const items = value.map((item, i) => {
    const where = `${key} ${i + 1}`;
    return read(fields(item, where), where);
  });
  if (new Set(items.map((item) => item.id)).size !== items.length) {
    throw new ProjectError(`This file is damaged: two ${key} have the same id.`);
  }
  return items;
}

/** Checks data from a file, a link or the browser's storage. Unknown keys are dropped. */
export function parseProject(input: unknown): Project {
  const root = fields(input, 'the project');
  if (root.format !== FORMAT) throw new ProjectError('This is not a Pixelreach file.');
  if (root.version !== FORMAT_VERSION) {
    throw new ProjectError(
      `This file has format version ${String(root.version)}. This planner reads version ${FORMAT_VERSION}.`,
    );
  }
  const siteFields = fields(root.site, 'the site');
  const site = {
    width: number(siteFields, 'width', 'the site', LIMITS.siteWidth),
    depth: number(siteFields, 'depth', 'the site', LIMITS.siteDepth),
  };
  const place = (item: Fields, where: string) => ({
    x: clamp(number(item, 'x', where), 0, site.width),
    y: clamp(number(item, 'y', where), 0, site.depth),
  });
  const named = (item: Fields, where: string) => ({
    id: text(item, 'id', where),
    name: text(item, 'name', where),
  });

  const targetFields = fields(root.target, 'the target');
  const kind = targetFields.kind as TargetKind;
  if (!TARGET_KINDS.includes(kind)) {
    throw new ProjectError('This file is damaged: the kind of target is not known.');
  }
  const model = fields(root.model, 'the model');
  const rules = fields(root.rules, 'the rules');

  return {
    format: FORMAT,
    version: FORMAT_VERSION,
    name: text(root, 'name', 'the project'),
    site,
    target: {
      kind,
      length: number(targetFields, 'length', 'the target', LIMITS.targetSide),
      width: number(targetFields, 'width', 'the target', LIMITS.targetSide),
      height: number(targetFields, 'height', 'the target', LIMITS.targetSide),
      speed: number(targetFields, 'speed', 'the target', LIMITS.speed),
    },
    model: {
      input: whole(model, 'input', 'the model', LIMITS.input),
      tilesX: whole(model, 'tilesX', 'the model', LIMITS.tiles),
      tilesY: whole(model, 'tilesY', 'the model', LIMITS.tiles),
    },
    rules: {
      minPixels: number(rules, 'minPixels', 'the rules', LIMITS.minPixels),
      minShare: number(rules, 'minShare', 'the rules', LIMITS.minShare),
    },
    cameras: list<Camera>(root, 'cameras', MAX_CAMERAS, (item, where) => ({
      ...named(item, where),
      ...place(item, where),
      height: number(item, 'height', where, LIMITS.cameraHeight),
      pan: wrapDegrees(number(item, 'pan', where)),
      tilt: number(item, 'tilt', where, LIMITS.tilt),
      fov: number(item, 'fov', where, LIMITS.fov),
      pixelsWide: whole(item, 'pixelsWide', where, LIMITS.pixelsWide),
      pixelsHigh: whole(item, 'pixelsHigh', where, LIMITS.pixelsHigh),
      exposure: number(item, 'exposure', where, LIMITS.exposure),
    })),
    blocks: list<Block>(root, 'blocks', MAX_BLOCKS, (item, where) => ({
      ...named(item, where),
      ...place(item, where),
      width: number(item, 'width', where, LIMITS.blockSide),
      depth: number(item, 'depth', where, LIMITS.blockSide),
      height: number(item, 'height', where, LIMITS.blockHeight),
      angle: wrapDegrees(number(item, 'angle', where)),
    })),
    zones: list<Zone>(root, 'zones', MAX_ZONES, (item, where) => ({
      ...named(item, where),
      ...place(item, where),
      width: number(item, 'width', where, LIMITS.zoneSide),
      depth: number(item, 'depth', where, LIMITS.zoneSide),
    })),
    probe: place(fields(root.probe, 'the sample target'), 'the sample target'),
  };
}

export function parseProjectText(source: string): Project {
  let data: unknown;
  try {
    data = JSON.parse(source);
  } catch {
    throw new ProjectError('This file is not valid JSON, so it can’t be opened.');
  }
  return parseProject(data);
}
