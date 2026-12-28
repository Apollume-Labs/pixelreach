import { create } from 'zustand';
import { fromLinkHash } from '../core/link';
import { MAX_BLOCKS, MAX_CAMERAS, MAX_ZONES, parseProjectText, ProjectError } from '../core/schema';
import { applyChange, type Change } from '../core/suggest';
import type { Block, Camera, Point, Project, Zone } from '../core/types';
import { clamp } from '../core/vec';
import { SCENES } from '../scenes';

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

interface State {
  project: Project;
  past: Project[];
  future: Project[];
  selection: Selection;
  fromAbove: boolean;
  notice: Notice | null;
  /** Counts loaded projects, so the 3D view knows when to frame the site again. */
  loads: number;

  /** A run of edits with the same key becomes one undo step. */
  edit: (change: (project: Project) => Project, mergeKey?: string) => void;
  endMerge: () => void;
  undo: () => void;
  redo: () => void;
  load: (project: Project) => void;
  apply: (change: Change) => void;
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
  notify: (notice: Notice | null) => void;
}

const LISTS = { camera: 'cameras', block: 'blocks', zone: 'zones' } as const;
const MAXIMUM = { camera: MAX_CAMERAS, block: MAX_BLOCKS, zone: MAX_ZONES } as const;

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
  if (linked && 'format' in linked) return { project: linked, notice: null, replaced: saved };
  const notice = linked && 'tone' in linked ? linked : null;
  return { project: saved ?? example, notice, replaced: null };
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
  // Undo brings back the plan that a link has replaced.
  past: start.replaced ? [start.replaced] : [],
  future: [],
  selection: firstCamera(start.project),
  fromAbove: false,
  notice: start.notice,
  loads: 0,

  edit(change, key) {
    const { project, past } = get();
    const next = change(project);
    if (JSON.stringify(next) === JSON.stringify(project)) return;
    const merge = key !== undefined && key === mergeKey;
    mergeKey = key;
    set({
      project: next,
      past: merge ? past : [...past, project].slice(-HISTORY_LENGTH),
      future: [],
      selection: stillThere(next, get().selection),
      notice: null,
    });
  },
  endMerge() {
    mergeKey = undefined;
  },
  undo() {
    const { past, project, future, selection } = get();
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
    const { past, project, future, selection } = get();
    const next = future[0];
    if (!next) return;
    mergeKey = undefined;
    set({
      project: next,
      past: [...past, project],
      future: future.slice(1),
      selection: stillThere(next, selection),
    });
  },
  load(project) {
    get().edit(() => project);
    set({ selection: firstCamera(project), loads: get().loads + 1, notice: null });
  },
  apply(change) {
    get().edit((project) => applyChange(project, change));
    if (change.kind === 'camera') set({ selection: { kind: 'camera', id: change.camera.id } });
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
    set({ selection: { kind, id } });
  },
  remove(kind, id) {
    get().edit((p) => ({
      ...p,
      [LISTS[kind]]: (p[LISTS[kind]] as { id: string }[]).filter((item) => item.id !== id),
    }));
  },
  setFromAbove: (fromAbove) => set({ fromAbove }),
  notify: (notice) => set({ notice }),
}));

/** Saves changes for the next visit, at most twice a second. */
export function startAutosave(): () => void {
  // A plan from a link is saved at once, because its link is taken out of the address.
  writeStorage(usePlanner.getState().project);
  let timer: ReturnType<typeof setTimeout> | undefined;
  const flush = () => {
    if (timer === undefined) return;
    clearTimeout(timer);
    timer = undefined;
    writeStorage(usePlanner.getState().project);
  };
  const stop = usePlanner.subscribe((state, before) => {
    if (state.project !== before.project) timer ??= setTimeout(flush, 500);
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
  const clear = () => history.replaceState(null, '', location.pathname + location.search);
  const onChange = () => {
    if (!location.hash) return;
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
  // The first link has been read by now. A shorter address avoids sharing an old version.
  if (location.hash) clear();
  addEventListener('hashchange', onChange);
  return () => removeEventListener('hashchange', onChange);
}
