import { describe, expect, it } from 'vitest';
import { fromLinkHash, toLinkHash } from '../../src/core/link';
import { parseProject, parseProjectText, ProjectError } from '../../src/core/schema';
import { emptyScene, SCENES } from '../../src/scenes';
import { camera, project } from './helpers';

/** Reads the test project after one value has been replaced. The path looks like cameras.0.fov. */
const broken = (path: string, value: unknown) => () => {
  const data: unknown = structuredClone(project());
  const keys = path.split('.');
  const last = keys.pop()!;
  const parent = keys.reduce((part, key) => (part as Record<string, unknown>)[key], data);
  (parent as Record<string, unknown>)[last] = value;
  return parseProject(data);
};

describe('parseProject', () => {
  it.each([...SCENES, emptyScene()].map((s) => [s.name, s] as const))(
    'accepts the example %s unchanged',
    (_, scene) => expect(parseProject(scene)).toEqual(scene),
  );

  it('drops keys it does not know', () => {
    expect(parseProject({ ...project(), extra: 1 })).not.toHaveProperty('extra');
  });

  it('refuses other files with a clear message', () => {
    expect(() => parseProject({ hello: 1 })).toThrow('not a Pixelreach file');
    expect(() => parseProject(null)).toThrow(ProjectError);
    expect(() => parseProjectText('{')).toThrow('not valid JSON');
    expect(broken('version', 9)).toThrow('format version 9');
  });

  it('names the part that is wrong', () => {
    expect(broken('cameras.0.fov', 500)).toThrow('"fov" in cameras 1 is 500');
    expect(broken('cameras.0.height', 'tall')).toThrow(ProjectError);
    expect(broken('model.tilesX', 1.5)).toThrow('whole number');
    expect(broken('target.kind', 'toString')).toThrow('kind of target');
    expect(broken('site.width', NaN)).toThrow(ProjectError);
  });

  it('refuses repeated ids and lists that are too long', () => {
    expect(broken('cameras', [camera(), camera()])).toThrow('same id');
    expect(
      broken(
        'cameras',
        Array.from({ length: 17 }, () => camera()),
      ),
    ).toThrow('most allowed is 16');
  });

  it('pulls items back onto the site', () => {
    const data = structuredClone(project());
    data.cameras[0]!.x = 999;
    expect(parseProject(data).cameras[0]!.x).toBe(40);
  });
});

describe('links', () => {
  it('carries a project with any letters', () => {
    const plan = { ...project(), name: 'ساحة التحميل, Zürich' };
    const hash = toLinkHash(plan);
    expect(hash).toMatch(/^#p=[\w-]+$/);
    expect(fromLinkHash(hash)).toEqual(plan);
  });

  it('ignores other addresses and explains broken links', () => {
    expect(fromLinkHash('#top')).toBeNull();
    expect(() => fromLinkHash('#p=%%%')).toThrow('incomplete');
    expect(() => fromLinkHash(toLinkHash(project()).slice(0, 91))).toThrow('incomplete');
  });
});
