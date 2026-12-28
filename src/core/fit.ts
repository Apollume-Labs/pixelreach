import type { Project } from './types';

/** Keeps everything on the site when it gets smaller. */
export function fitToSite(project: Project): Project {
  const { width, depth } = project.site;
  const inside = <T extends { x: number; y: number }>(item: T): T => ({
    ...item,
    x: Math.min(item.x, width),
    y: Math.min(item.y, depth),
  });
  return {
    ...project,
    cameras: project.cameras.map(inside),
    blocks: project.blocks.map(inside),
    zones: project.zones.map(inside),
    probe: inside(project.probe),
  };
}
