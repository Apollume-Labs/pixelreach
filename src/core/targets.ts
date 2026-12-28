import type { Target, TargetKind } from './types';

/** Typical sizes. Every value can be changed in the planner. */
export const TARGETS: Record<Exclude<TargetKind, 'custom'>, Target> = {
  person: { kind: 'person', length: 0.5, width: 0.5, height: 1.7, speed: 1.4 },
  car: { kind: 'car', length: 4.4, width: 1.8, height: 1.5, speed: 5 },
  truck: { kind: 'truck', length: 12, width: 2.5, height: 3.8, speed: 4 },
  bicycle: { kind: 'bicycle', length: 1.8, width: 0.6, height: 1.7, speed: 4 },
  parcel: { kind: 'parcel', length: 0.4, width: 0.3, height: 0.3, speed: 0.5 },
};

export const TARGET_NAMES: Record<TargetKind, { one: string; many: string }> = {
  person: { one: 'person', many: 'people' },
  car: { one: 'car', many: 'cars' },
  truck: { one: 'truck', many: 'trucks' },
  bicycle: { one: 'cyclist', many: 'cyclists' },
  parcel: { one: 'parcel', many: 'parcels' },
  custom: { one: 'object', many: 'objects' },
};

export const TARGET_KINDS = Object.keys(TARGET_NAMES) as TargetKind[];
