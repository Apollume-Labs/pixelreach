import { create } from 'zustand';
import { fromLinkHash, isLink } from '../core/link';
import { MAX_BLOCKS, MAX_CAMERAS, MAX_ZONES, parseProjectText, ProjectError } from '../core/schema';
import { applyChange, type Change } from '../core/suggest';
import type { Block, Camera, Point, Project, Zone } from '../core/types';
import { clamp } from '../core/vec';
import { SCENES } from '../scenes';
import { PLANNER_HASH } from './screen';

const STORAGE_KEY = 'pixelreach.project';
const HISTORY_LENGTH = 100;

export type ItemKind = 'camera' | 'block' | 'zone';
export type Selection = { kind: ItemKind; id: string } | { kind: 'probe' } | null;
export interface Notice {
  tone: 'info' | 'error';
  text: string;
  /** An address for the person to copy by hand. */
  link?: string;
}

/** A suggestion that is shown but not kept yet. */
export interface Trial {
  change: Change;
  /** The plan without the change. */
  before: Project;
  /** The selected camera when the trial began. The suggestions were worked out for it. */
  cameraId: string | null;
}

/** The parts of the side panel. */
export type Tab = 'help' | 'site' | 'model';

interface State {
  /** The plan on the screen, with the change that is being tried. */
  project: Project;
  trial: Trial | null;
  past: Project[];
  future: Project[];
  selection: Selection;
  fromAbove: boolean;
  tab: Tab;
  notice: Notice | null;
  /** True once there is a plan of the person's own, from now or from the last visit. */
  started: boolean;
  /** Counts loaded projects, so the 3D view knows when to frame the site again. */
  loads: number;

  /** A run of edits with the same key becomes one undo step. */
  edit: (change: (project: Project) => Project, mergeKey?: string) => void;
  endMerge: () => void;
  undo: () => void;
  redo: () => void;
  load: (project: Project) => void;
  /** Shows a suggestion without keeping it. Another one takes its place. */
  tryOut: (change: Change) => void;
  keep: () => void;
  goBack: () => void;
  select: (selection: Selection) => void;
  updateItem: (
    kind: ItemKind,
    id: string,
    patch: Partial<Camera & Block & Zone>,
    live?: boolean,
  ) => void;
  move: (target: NonNullable<Selection>, to: Point) => void;
  add: (kind: ItemKind) => void;
  remove: (kind: ItemKind, id: string) => void;
  setFromAbove: (fromAbove: boolean) => void;
  setTab: (tab: Tab) => void;
  notify: (notice: Notice | null) => void;
}

const LISTS = { camera: 'cameras', block: 'blocks', zone: 'zones' } as const;
const MAXIMUM = { camera: MAX_CAMERAS, block: MAX_BLOCKS, zone: MAX_ZONES } as const;

const cameraOf = (selection: Selection): string | null =>
  selection?.kind === 'camera' ? selection.id : null;

const firstCamera = (project: Project): Selection =>
  project.cameras[0] ? { kind: 'camera', id: project.cameras[0].id } : null;

const stillThere = (project: Project, selection: Selection): Selection =>
  selection && selection.kind !== 'probe'
    ? project[LISTS[selection.kind]].some((item) => item.id === selection.id)
      ? selection
      : null
    : selection;

interface Start {
  project: Project;
  notice: Notice | null;
  /** The plan from the last visit, when a link takes its place. */
  replaced: Project | null;
  /** False on the first visit, when the plan is only the example. */
  started: boolean;
}

/** The project to start with: from the link, then from the last visit, then an example. */
export function readStart(hash: string, stored: string | null): Start {
  const example = SCENES[0]!;
  const attempt = (read: () => Project | null): Project | null | Notice => {
    try {
      return read();
    } catch (error) {
      if (error instanceof ProjectError) return { tone: 'error', text: error.message };
      throw error;
    }
  };
  const linked = attempt(() => fromLinkHash(hash));
  const read = stored === null ? null : attempt(() => parseProjectText(stored));
  const saved = read && 'format' in read ? read : null;
  if (linked && 'format' in linked) {
    return { project: linked, notice: null, replaced: saved, started: true };
  }
  const notice = linked && 'tone' in linked ? linked : null;
  return { project: saved ?? example, notice, replaced: null, started: saved !== null };
}

function readStorage(): string | null {
  try {
    return localStorage.getItem(STORAGE_KEY);
  } catch {
    return null; // Storage can be switched off in the browser.
  }
}

function writeStorage(project: Project): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(project));
  } catch {
    // Without storage the planner still works. Only the last visit is not remembered.
  }
}

const start = readStart(location.hash, readStorage());
let mergeKey: string | undefined;

export const usePlanner = create<State>()((set, get) => ({
  project: start.project,
  trial: null,
  // Undo brings back the plan that a link has replaced.
  past: start.replaced ? [start.replaced] : [],
  future: [],
  selection: firstCamera(start.project),
  fromAbove: false,
  tab: 'help',
  notice: start.notice,
  started: start.started,
  loads: 0,

  edit(change, key) {
    const { project, past, trial } = get();
    const next = change(project);
    if (JSON.stringify(next) === JSON.stringify(project)) return;
    const merge = key !== undefined && key === mergeKey;
    mergeKey = key;
    // Editing what is being tried keeps it, as a step of its own.
    const steps = trial ? [...past, trial.before] : past;
    set({
      project: next,
      trial: null,
      past: merge ? steps : [...steps, project].slice(-HISTORY_LENGTH),
      future: [],
      selection: stillThere(next, get().selection),
      notice: null,
      started: true,
    });
  },
  endMerge() {
    mergeKey = undefined;
  },
  undo() {
    const { past, project, future, selection, trial, goBack } = get();
    if (trial) return goBack();
    const previous = past.at(-1);
    if (!previous) return;
    mergeKey = undefined;
    set({
      project: previous,
      past: past.slice(0, -1),
      future: [project, ...future],
      selection: stillThere(previous, selection),
    });
  },
  redo() {
    const { past, project, future, selection, trial } = get();
    const next = future[0];
    if (!next || trial) return;
    mergeKey = undefined;
    set({
      project: next,
      past: [...past, project],
      future: future.slice(1),
      selection: stillThere(next, selection),
    });
  },
  load(project) {
    get().goBack();
    get().edit(() => project);
    set({
      selection: firstCamera(project),
      loads: get().loads + 1,
      tab: 'help',
      notice: null,
      started: true,
    });
  },
  tryOut(change) {
    const { project, trial, selection } = get();
    const before = trial?.before ?? project;
    mergeKey = undefined;
    set({
      project: applyChange(before, change),
      trial: { change, before, cameraId: trial ? trial.cameraId : cameraOf(selection) },
      selection: stillThere(before, selection),
      notice: null,
    });
  },
  keep() {
    const { trial, past } = get();
    if (!trial) return;
    set({
      trial: null,
      past: [...past, trial.before].slice(-HISTORY_LENGTH),
      future: [],
      started: true,
    });
    if (trial.change.kind === 'camera') {
      set({ selection: { kind: 'camera', id: trial.change.camera.id } });
    }
  },
  goBack() {
    const { trial, selection } = get();
    if (!trial) return;
    set({ project: trial.before, trial: null, selection: stillThere(trial.before, selection) });
  },
  select: (selection) => set({ selection }),
  updateItem(kind, id, patch, live = false) {
    get().edit(
      (project) => ({
        ...project,
        [LISTS[kind]]: project[LISTS[kind]].map((item) =>
          item.id === id ? { ...item, ...patch } : item,
        ),
      }),
      live ? `${kind}:${id}:${Object.keys(patch).join()}` : undefined,
    );
  },
  move(target, to) {
    const { site } = get().project;
    const at = {
      x: Number(clamp(to.x, 0, site.width).toFixed(2)),
      y: Number(clamp(to.y, 0, site.depth).toFixed(2)),
    };
    if (target.kind === 'probe') get().edit((p) => ({ ...p, probe: at }), 'probe');
    else get().updateItem(target.kind, target.id, at, true);
  },
  add(kind) {
    const { project, notify } = get();
    const existing: { id: string }[] = project[LISTS[kind]];
    if (existing.length >= MAXIMUM[kind]) {
      notify({ tone: 'error', text: `The most ${LISTS[kind]} in one plan is ${MAXIMUM[kind]}.` });
      return;
    }
    let n = existing.length + 1;
    while (existing.some((item) => item.id === `${kind}-${n}`)) n++;
    const id = `${kind}-${n}`;
    const { width, depth } = project.site;
    const item: Camera | Block | Zone =
      kind === 'camera'
        ? {
            id,
            name: `Camera ${n}`,
            x: width / 2,
            y: 0.3,
            height: 4,
            pan: 90,
            tilt: 20,
            fov: 90,
            pixelsWide: 3840,
            pixelsHigh: 2160,
            exposure: 1 / 100,
          }
        : kind === 'block'
          ? {
              id,
              name: `Block ${n}`,
              x: width / 2,
              y: depth / 2,
              width: Math.min(4, width / 4),
              depth: Math.min(2, depth / 4),
              height: 2.5,
              angle: 0,
            }
          : {
              id,
              name: `Area ${n}`,
              x: width / 4,
              y: depth / 4,
              width: width / 2,
              depth: depth / 2,
            };
    get().edit((p) => ({ ...p, [LISTS[kind]]: [...p[LISTS[kind]], item] }));
    set({ selection: { kind, id }, tab: 'site' });
  },
  remove(kind, id) {
    get().edit((p) => ({
      ...p,
      [LISTS[kind]]: (p[LISTS[kind]] as { id: string }[]).filter((item) => item.id !== id),
    }));
  },
  setFromAbove: (fromAbove) => set({ fromAbove }),
  setTab: (tab) => set({ tab }),
  notify: (notice) => set({ notice }),
}));

/** Saves changes for the next visit, at most twice a second. A change on trial is not saved. */
export function startAutosave(): () => void {
  const save = () => {
    const { project, trial } = usePlanner.getState();
    writeStorage(trial?.before ?? project);
  };
  // A plan from a link is saved at once, because its link is taken out of the address.
  if (usePlanner.getState().started) save();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const flush = () => {
    if (timer === undefined) return;
    clearTimeout(timer);
    timer = undefined;
    save();
  };
  const stop = usePlanner.subscribe((state, before) => {
    // Keeping a change on trial does not change the project that is shown.
    const changed = state.project !== before.project || state.trial !== before.trial;
    if (state.started && (changed || !before.started)) timer ??= setTimeout(flush, 500);
  });
  addEventListener('pagehide', flush);
  return () => {
    flush();
    stop();
    removeEventListener('pagehide', flush);
  };
}

/** Opens the plan when a link is pasted into a tab that already runs the planner. */
export function followLinks(): () => void {
  // A shorter address avoids sharing an old version.
  const clear = () =>
    history.replaceState(null, '', location.pathname + location.search + PLANNER_HASH);
  const onChange = () => {
    if (!isLink(location.hash)) return;
    const { load, notify } = usePlanner.getState();
    try {
      const project = fromLinkHash(location.hash);
      if (project) load(project);
    } catch (error) {
      if (!(error instanceof ProjectError)) throw error;
      notify({ tone: 'error', text: error.message });
    }
    clear();
  };
  // The first link has been read by now.
  if (isLink(location.hash)) clear();
  addEventListener('hashchange', onChange);
  return () => removeEventListener('hashchange', onChange);
}
