import type { Coverage } from '../core/coverage';
import type { CameraMeasurement } from '../core/measure';
import { createViewer } from '../core/measure';
import { bestRun } from '../core/optics';
import type { Project } from '../core/types';
import { closeUp } from './closeUp';
import { FrameCamera } from './FrameCamera';
import { PAPER } from './looks';
import { SiteModel } from './SiteModel';
import type { SiteScene } from './SiteScene';

export interface ReportPictures {
  /** The site from the usual place, in colours for paper. */
  site: string | null;
  /** The sample target as recorded and as the model gets it. Null when no camera has it in frame. */
  pair: { recorded: string; received: string } | null;
}

/** Twice the width of an A4 page on screen, so that print stays sharp. */
const SITE_SIZE = { width: 1400, height: 760 };

const enlarge = (picture: ImageData) => Math.max(1, Math.floor(600 / picture.width));

/** Each pixel becomes a block of `size` pixels, because print programs smooth small pictures. */
function toUrl(picture: ImageData, size = 1): string {
  const canvas = document.createElement('canvas');
  canvas.width = picture.width;
  canvas.height = picture.height;
  canvas.getContext('2d')!.putImageData(picture, 0, 0);
  if (size === 1) return canvas.toDataURL('image/png');
  const large = document.createElement('canvas');
  large.width = picture.width * size;
  large.height = picture.height * size;
  const context = large.getContext('2d')!;
  context.imageSmoothingEnabled = false;
  context.drawImage(canvas, 0, 0, large.width, large.height);
  return large.toDataURL('image/png');
}

function drawPair(project: Project, found: CameraMeasurement): ReportPictures['pair'] {
  if (!found.box) return null;
  const { camera, box } = found;
  const frameCamera = new FrameCamera();
  try {
    frameCamera.setProject(project, found.turned);
    const { scale } = bestRun(createViewer(camera, project).runs, box);
    const region = closeUp(box, camera.pixelsWide, camera.pixelsHigh);
    const picture = frameCamera.draw(camera, region, scale);
    return {
      recorded: toUrl(picture.camera),
      received: toUrl(picture.model, enlarge(picture.model)),
    };
  } finally {
    frameCamera.destroy();
  }
}

/** Draws what the report shows. Without 3D in the browser there are no pictures. */
export function drawReportPictures(
  scene: SiteScene | null,
  project: Project,
  coverage: Coverage,
  found: CameraMeasurement | null,
): ReportPictures {
  if (!scene) return { site: null, pair: null };
  const model = new SiteModel(PAPER);
  model.setProject(project, null, found?.turned ?? false);
  model.setCoverage(coverage, project.site);
  const site = scene.picture(model, SITE_SIZE);
  model.destroy();
  return { site, pair: found && drawPair(project, found) };
}
