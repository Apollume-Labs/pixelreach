// @vitest-environment happy-dom
import { beforeEach, describe, expect, it } from 'vitest';
import { toLinkHash } from '../../src/core/link';
import { SCENES } from '../../src/scenes';
import { readStart, usePlanner } from '../../src/state/store';
import { project } from './helpers';

const planner = () => usePlanner.getState();

beforeEach(() => {
  usePlanner.setState({ project: project(), past: [], future: [], selection: null, notice: null });
  planner().endMerge();
});

describe('history', () => {
  it('joins one drag into one undo step', () => {
    for (const x of [1, 2, 3]) planner().move({ kind: 'camera', id: 'camera-1' }, { x, y: 5 });
    planner().endMerge();
    planner().move({ kind: 'camera', id: 'camera-1' }, { x: 9, y: 5 });
    expect(planner().past).toHaveLength(2);
    planner().undo();
    expect(planner().project.cameras[0]!.x).toBe(3);
    planner().undo();
    expect(planner().project).toEqual(project());
    planner().redo();
    expect(planner().project.cameras[0]!.x).toBe(3);
  });

  it('keeps separate choices as separate steps', () => {
    for (const fov of [40, 60]) planner().updateItem('camera', 'camera-1', { fov });
    planner().undo();
    expect(planner().project.cameras[0]!.fov).toBe(40);
  });

  it('ignores a choice that changes nothing', () => {
    planner().add('block');
    planner().undo();
    planner().updateItem('camera', 'camera-1', { fov: 90 });
    expect(planner().past).toHaveLength(0);
    expect(planner().future).toHaveLength(1);
  });

  it('forgets the redo steps after a new edit', () => {
    planner().add('block');
    planner().undo();
    planner().add('zone');
    expect(planner().future).toEqual([]);
  });

  it('drops the selection of an item that is gone', () => {
    planner().add('block');
    expect(planner().selection).toEqual({ kind: 'block', id: 'block-1' });
    planner().undo();
    expect(planner().selection).toBeNull();
  });
});

describe('items', () => {
  it('keeps moved items on the site', () => {
    planner().move({ kind: 'probe' }, { x: -4, y: 99 });
    expect(planner().project.probe).toEqual({ x: 0, y: 20 });
  });

  it('never repeats an id', () => {
    planner().add('camera');
    planner().remove('camera', 'camera-1');
    planner().add('camera');
    const ids = planner().project.cameras.map((c) => c.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('stops at the largest number of cameras', () => {
    for (let i = 0; i < 20; i++) planner().add('camera');
    expect(planner().project.cameras).toHaveLength(16);
    expect(planner().notice?.tone).toBe('error');
  });
});

describe('readStart', () => {
  const saved = JSON.stringify({ ...project(), name: 'Saved' });

  it('prefers the link, then the last visit, then an example', () => {
    expect(readStart(toLinkHash(project()), saved).project.name).toBe('Test site');
    expect(readStart('', saved).project.name).toBe('Saved');
    expect(readStart('', null).project).toBe(SCENES[0]);
  });

  it('hands back the saved plan that a link replaces', () => {
    expect(readStart(toLinkHash(project()), saved).replaced?.name).toBe('Saved');
  });

  it('keeps the saved plan and explains when a link is broken', () => {
    const start = readStart('#p=abc', saved);
    expect(start.project.name).toBe('Saved');
    expect(start.notice?.tone).toBe('error');
  });

  it('starts with an example when the saved plan is damaged', () => {
    expect(readStart('', '{"format":"pixelreach"}').project).toBe(SCENES[0]);
  });
});
