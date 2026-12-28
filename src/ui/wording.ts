import type { Coverage } from '../core/coverage';
import type { CameraMeasurement, Measurement } from '../core/measure';
import type { Change } from '../core/suggest';
import { TARGET_NAMES } from '../core/targets';
import type { Camera, Project } from '../core/types';
import { wrapDegrees } from '../core/vec';

export const trim = (value: number, digits = 1): string => String(Number(value.toFixed(digits)));

/** A share as a percentage that never rounds something down to 0 or up to 100. */
export function percent(share: number): string {
  if (share <= 0) return '0%';
  if (share < 0.01) return 'under 1%';
  if (share >= 1) return '100%';
  return `${Math.min(99, Math.round(share * 100))}%`;
}

export const shutter = (seconds: number): string =>
  seconds >= 0.5 ? `${trim(seconds)} s` : `1/${Math.round(1 / seconds)} s`;

export function headline(project: Project, coverage: Coverage | null): string {
  if (project.cameras.length === 0) return 'Add a camera to see what the model gets';
  if (!coverage) return 'Checking the site';
  if (coverage.counted === 0) return 'There is no open ground to check';
  const { many } = TARGET_NAMES[project.target.kind];
  const where = project.zones.length > 0 ? 'the marked areas' : 'this site';
  return `The model sees ${many} well in ${percent(coverage.good)} of ${where}`;
}

export function verdictLine(
  project: Project,
  camera: Camera | null,
  found: Measurement | null,
): string {
  const { one } = TARGET_NAMES[project.target.kind];
  if (!camera || !found) return 'There is no camera on this site';
  const size = Math.floor(found.modelPixels);
  switch (found.verdict) {
    case 'outside':
      return `${camera.name} doesn’t have this ${one} in frame`;
    case 'hidden':
      return found.share === 0
        ? `This ${one} is hidden from ${camera.name}`
        : `Only ${percent(found.share)} of this ${one} is in view`;
    case 'good':
      return `This ${one} is ${size} px to the model. That is enough.`;
    default:
      return `This ${one} is ${size} px to the model. It needs ${trim(project.rules.minPixels)}.`;
  }
}

export function changeLabel(change: Change, project: Project): string {
  const camera =
    'cameraId' in change ? project.cameras.find((c) => c.id === change.cameraId) : undefined;
  const name = camera?.name ?? 'the camera';
  switch (change.kind) {
    case 'input':
      return `Raise the model input to ${change.input} px`;
    case 'tiles':
      return `Cut the frame into ${change.tilesX} × ${change.tilesY} tiles`;
    case 'lens':
      return `Give ${name} a ${trim(change.fov)}° lens`;
    case 'height':
      return `Mount ${name} at ${trim(change.height)} m`;
    case 'aim': {
      const parts: string[] = [];
      const turn = camera ? wrapDegrees(change.pan - camera.pan + 180) - 180 : 0;
      const dip = camera ? change.tilt - camera.tilt : 0;
      if (Math.abs(turn) >= 1) {
        parts.push(`turn it ${Math.abs(Math.round(turn))}° ${turn > 0 ? 'left' : 'right'}`);
      }
      if (Math.abs(dip) >= 1) {
        parts.push(`tilt it ${Math.abs(Math.round(dip))}° ${dip > 0 ? 'down' : 'up'}`);
      }
      return `Aim ${name}: ${parts.join(', ')}`;
    }
    case 'camera':
      return `Add a camera at ${trim(change.camera.x)} × ${trim(change.camera.y)} m`;
  }
}

/** What a change costs the model. Changes that cost nothing say nothing. */
export const workloadLabel = (workload: number): string =>
  workload <= 1.001
    ? 'No extra work for the model'
    : `${trim(workload)} times the work for the model`;

export const cameraSummary = (found: CameraMeasurement | null): string =>
  found ? `${found.camera.name}, ${trim(found.distance)} m away` : '';
