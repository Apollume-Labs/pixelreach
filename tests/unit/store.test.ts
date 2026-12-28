// @vitest-environment happy-dom
import { beforeEach, describe, expect, it } from 'vitest';
import { toLinkHash } from '../../src/core/link';
import { SCENES } from '../../src/scenes';
import type { Project } from '../../src/core/types';
import { readStart, startAutosave, usePlanner } from '../../src/state/store';
import { project } from './helpers';

const planner = () => usePlanner.getState();

beforeEach(() => {
  usePlanner.setState({
    project: project(),
    past: [],
    future: [],
    trial: null,
    selection: null,
    notice: null,
  });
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

describe('a suggestion on trial', () => {
  const change = { kind: 'input', input: 960 } as const;
  const addsCamera = {
    kind: 'camera',
    camera: { ...project().cameras[0]!, id: 'camera-2', name: 'Camera 2' },
  } as const;

  it('is shown, and going back leaves no trace', () => {
    const before = planner().project;
    planner().tryOut(change);
    expect(planner().project.model.input).toBe(960);
    planner().goBack();
    expect(planner().project).toBe(before);
    expect(planner().past).toHaveLength(0);
  });

  it('starts from the plan, not from another one on trial', () => {
    planner().tryOut(change);
    planner().tryOut(addsCamera);
    expect(planner().project.model.input).toBe(project().model.input);
    expect(planner().project.cameras).toHaveLength(2);
  });

  it('becomes one step when it is kept', () => {
    const before = planner().project;
    planner().tryOut(addsCamera);
    planner().keep();
    expect(planner().trial).toBeNull();
    expect(planner().selection).toEqual({ kind: 'camera', id: 'camera-2' });
    planner().undo();
    expect(planner().project).toBe(before);
  });

  it('is kept as its own step by an edit', () => {
    planner().tryOut(change);
    planner().move({ kind: 'probe' }, { x: 1, y: 1 });
    expect(planner().trial).toBeNull();
    planner().undo();
    expect(planner().project.model.input).toBe(960);
    planner().undo();
    expect(planner().project.model.input).toBe(project().model.input);
  });

  it('ends with undo, and with opening another plan', () => {
    planner().tryOut(change);
    planner().undo();
    expect(planner().project).toEqual(project());
    planner().tryOut(change);
    planner().load(SCENES[1]!);
    planner().undo();
    expect(planner().project).toEqual(project());
  });

  it('is not saved for the next visit until it is kept', () => {
    const stored = () => JSON.parse(localStorage.getItem('pixelreach.project')!) as Project;
    planner().add('block');
    const stop = startAutosave();
    planner().tryOut(change);
    stop();
    expect(stored().model.input).toBe(project().model.input);
    const stopAgain = startAutosave();
    planner().keep();
    stopAgain();
    expect(stored().model.input).toBe(960);
  });
});

describe('readStart', () => {
  const saved = JSON.stringify({ ...project(), name: 'Saved' });

  it('prefers the link, then the last visit, then an example', () => {
    expect(readStart(toLinkHash(project()), saved).project.name).toBe('Test site');
    expect(readStart('', saved).project.name).toBe('Saved');
    expect(readStart('', null).project).toBe(SCENES[0]);
  });

  it('knows a first visit', () => {
    expect(readStart('', null).started).toBe(false);
    expect(readStart('', saved).started).toBe(true);
    expect(readStart(toLinkHash(project()), null).started).toBe(true);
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
