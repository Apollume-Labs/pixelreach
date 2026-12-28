import {
  Mesh,
  PCFShadowMap,
  PerspectiveCamera,
  Plane,
  Raycaster,
  Vector2,
  Vector3,
  WebGLRenderer,
} from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import type { Coverage } from '../core/coverage';
import type { Point, Project } from '../core/types';
import type { Selection } from '../state/store';
import type { Size } from './FrameCamera';
import { MAP } from './looks';
import { LAYER } from './objects';
import { SiteModel } from './SiteModel';
import { toScene } from './solids';

export interface SceneEvents {
  onSelect: (selection: Selection) => void;
  onMove: (target: NonNullable<Selection>, to: Point) => void;
  onMoveEnd: () => void;
}

/** A page element that stands at a place on the site. */
export interface SiteLabel {
  element: HTMLElement;
  at: Point & { z: number };
}

interface Drag {
  target: NonNullable<Selection>;
  plane: Plane;
  offset: Vector3;
}

const VIEW_FROM = new Vector3(0.62, 0.8, 0.78).normalize();
const VIEW_FROM_ABOVE = new Vector3(0, 1, 0.0001).normalize();
/** Pointer travel in CSS pixels that still counts as a click. */
const CLICK_SLACK = 5;
const EYE_FOV = 32;
/** So narrow that walls don't lean in the view from above. */
const EYE_FOV_ABOVE = 5;
/** Share of the picture that the site fills. The rest leaves room for cameras on its edge. */
const FILL = 0.9;

/** The 3D view of the site that a person can turn and edit. It draws only after a change. */
export class SiteScene {
  readonly #renderer: WebGLRenderer;
  readonly #eye = new PerspectiveCamera(EYE_FOV, 1, 0.5, 3000);
  readonly #controls: OrbitControls;
  readonly #events: SceneEvents;
  readonly #container: HTMLElement;
  readonly #resize: ResizeObserver;
  readonly #model = new SiteModel(MAP);
  #labels: readonly SiteLabel[] = [];
  #fromAbove = false;
  #movedByPerson = false;
  #frame = 0;
  #drag: Drag | null = null;
  #pressed: { x: number; y: number } | null = null;

  constructor(container: HTMLElement, events: SceneEvents) {
    this.#container = container;
    this.#events = events;
    this.#renderer = new WebGLRenderer({ antialias: true, alpha: true });
    this.#renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    this.#renderer.shadowMap.enabled = true;
    this.#renderer.shadowMap.type = PCFShadowMap;
    const canvas = this.#renderer.domElement;
    canvas.setAttribute('aria-hidden', 'true');
    container.append(canvas);

    this.#eye.layers.enable(LAYER.marks);

    // Listen before the controls do, so that dragging an object can switch them off.
    canvas.addEventListener('pointerdown', this.#onDown);
    canvas.addEventListener('pointermove', this.#onMove);
    canvas.addEventListener('pointerup', this.#onUp);
    canvas.addEventListener('pointercancel', this.#onUp);
    this.#controls = new OrbitControls(this.#eye, canvas);
    this.#controls.maxPolarAngle = Math.PI / 2 - 0.05;
    this.#controls.addEventListener('change', this.requestDraw);
    this.#controls.addEventListener('start', () => {
      this.#movedByPerson = true;
    });
    this.#resize = new ResizeObserver(this.#onResize);
    this.#resize.observe(container);
  }

  destroy(): void {
    cancelAnimationFrame(this.#frame);
    this.#resize.disconnect();
    this.#controls.dispose();
    this.#model.destroy();
    this.#renderer.dispose();
    this.#renderer.domElement.remove();
  }

  requestDraw = (): void => {
    this.#frame ||= requestAnimationFrame(() => {
      this.#frame = 0;
      this.#draw();
    });
  };

  setProject(project: Project, selection: Selection, turned: boolean): void {
    const before = this.#model.size;
    this.#model.setProject(project, selection, turned);
    const { width, depth } = this.#model.size;
    if (width !== before.width || depth !== before.depth) this.#movedByPerson = false;
    if (!this.#movedByPerson) this.#fit();
    this.requestDraw();
  }

  setCoverage(coverage: Coverage, site: Project['site']): void {
    this.#model.setCoverage(coverage, site);
    this.requestDraw();
  }

  /** Keeps page elements at places on the site while the view moves. */
  setLabels(labels: readonly SiteLabel[]): void {
    this.#labels = labels;
    this.requestDraw();
  }

  setFromAbove(fromAbove: boolean): void {
    this.#fromAbove = fromAbove;
    this.#controls.enableRotate = !fromAbove;
    this.frameSite();
  }

  /** Shows the whole site again. */
  frameSite(): void {
    this.#movedByPerson = false;
    this.#fit();
    this.requestDraw();
  }

  /** A picture of another model of the same site from the usual place, for the report. */
  picture(model: SiteModel, { width, height }: Size): string {
    const { fov, aspect } = this.#eye;
    const position = this.#eye.position.clone();
    const target = this.#controls.target.clone();
    const { minDistance, maxDistance } = this.#controls;
    const ratio = this.#renderer.getPixelRatio();
    this.#renderer.setPixelRatio(1);
    this.#renderer.setSize(width, height, false);
    this.#eye.aspect = width / height;
    this.#fit(false);
    this.#render(model);
    const picture = this.#renderer.domElement.toDataURL('image/png');

    this.#eye.fov = fov;
    this.#eye.aspect = aspect;
    this.#eye.position.copy(position);
    this.#controls.target.copy(target);
    this.#controls.minDistance = minDistance;
    this.#controls.maxDistance = maxDistance;
    this.#controls.update();
    this.#renderer.setPixelRatio(ratio);
    this.#onResize();
    return picture;
  }

  #draw(): void {
    // Before the first project there is no distance yet, and a near plane of 0 breaks the lens.
    if (this.#model.size.width === 0) return;
    this.#render(this.#model);
    this.#placeLabels();
  }

  #render(model: SiteModel): void {
    // Near and far follow the distance, or flat layers flicker on large sites.
    const distance = this.#controls.getDistance();
    this.#eye.near = distance * 0.02;
    this.#eye.far = distance * 10 + 1000;
    this.#eye.updateProjectionMatrix();
    this.#renderer.render(model.scene, this.#eye);
  }

  #placeLabels(): void {
    const { clientWidth, clientHeight } = this.#container;
    for (const { element, at } of this.#labels) {
      const seen = toScene(at.x, at.y, at.z).project(this.#eye);
      element.style.visibility = Math.abs(seen.z) < 1 ? 'visible' : 'hidden';
      element.style.left = `${((seen.x + 1) / 2) * clientWidth}px`;
      element.style.top = `${((1 - seen.y) / 2) * clientHeight}px`;
    }
  }

  /** Moves the eye back until every corner of the site is in the picture. */
  #fit(fromAbove = this.#fromAbove): void {
    const { width, depth } = this.#model.size;
    if (width === 0 || this.#eye.aspect <= 0) return;
    const middle = toScene(width / 2, depth / 2, 0);
    const from = fromAbove ? VIEW_FROM_ABOVE : VIEW_FROM;
    const top = fromAbove ? 0 : this.#model.top;
    this.#eye.fov = fromAbove ? EYE_FOV_ABOVE : EYE_FOV;
    this.#eye.updateProjectionMatrix();
    const corners = [0, width].flatMap((x) =>
      [0, depth].flatMap((y) => [0, top].map((z) => toScene(x, y, z))),
    );
    const bounds = (distance: number) => {
      this.#eye.position.copy(middle).addScaledVector(from, distance);
      this.#eye.lookAt(middle);
      this.#eye.updateMatrixWorld();
      const seen = corners.map((c) => c.clone().project(this.#eye));
      return Math.max(...seen.flatMap((p) => [Math.abs(p.x), Math.abs(p.y)]));
    };
    let near = Math.hypot(width, depth) * 0.6;
    let far = near * 60;
    for (let i = 0; i < 24; i++) {
      const distance = (near + far) / 2;
      if (bounds(distance) > FILL) near = distance;
      else far = distance;
    }
    bounds(far);
    this.#controls.target.copy(middle);
    this.#controls.minDistance = far * 0.05;
    this.#controls.maxDistance = far * 3;
    this.#controls.update();
  }

  #onResize = (): void => {
    const { clientWidth, clientHeight } = this.#container;
    if (clientWidth === 0 || clientHeight === 0) return;
    this.#renderer.setSize(clientWidth, clientHeight);
    this.#eye.aspect = clientWidth / clientHeight;
    this.#eye.updateProjectionMatrix();
    if (!this.#movedByPerson) this.#fit();
    this.#draw();
  };

  #ray(event: PointerEvent): Raycaster {
    const bounds = this.#renderer.domElement.getBoundingClientRect();
    const ray = new Raycaster();
    ray.layers.enable(LAYER.marks);
    ray.params.Line.threshold = 0.15;
    ray.setFromCamera(
      new Vector2(
        ((event.clientX - bounds.left) / bounds.width) * 2 - 1,
        1 - ((event.clientY - bounds.top) / bounds.height) * 2,
      ),
      this.#eye,
    );
    return ray;
  }

  #targetAt(ray: Raycaster): { target: NonNullable<Selection>; point: Vector3 } | null {
    for (const hit of ray.intersectObjects(this.#model.items, true)) {
      // Lines are too thin to aim at, except the outline of an area.
      const target = hit.object.parent && findTarget(hit.object);
      if (!target) continue;
      if (hit.object instanceof Mesh || target.kind === 'zone') return { target, point: hit.point };
    }
    return null;
  }

  #onDown = (event: PointerEvent): void => {
    if (event.button !== 0 || !event.isPrimary) return;
    this.#pressed = { x: event.clientX, y: event.clientY };
    // Finish typing first, while the item that it belongs to is still selected.
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    const hit = this.#targetAt(this.#ray(event));
    if (!hit) return;
    this.#events.onSelect(hit.target);
    this.#controls.enabled = false;
    this.#renderer.domElement.setPointerCapture(event.pointerId);
    this.#drag = {
      target: hit.target,
      plane: new Plane(new Vector3(0, 1, 0), -hit.point.y),
      offset: hit.point.clone().sub(this.#positionOf(hit.target)),
    };
  };

  #onMove = (event: PointerEvent): void => {
    if (!event.isPrimary) return;
    if (!this.#drag) {
      if (event.buttons === 0) {
        const over = this.#targetAt(this.#ray(event)) !== null;
        this.#renderer.domElement.style.cursor = over ? 'move' : 'grab';
      }
      return;
    }
    if (this.#pressed) {
      const travel = Math.hypot(event.clientX - this.#pressed.x, event.clientY - this.#pressed.y);
      if (travel < CLICK_SLACK) return;
      this.#pressed = null;
    }
    const point = this.#ray(event).ray.intersectPlane(this.#drag.plane, new Vector3());
    if (!point) return;
    point.sub(this.#drag.offset);
    this.#events.onMove(this.#drag.target, { x: point.x, y: -point.z });
  };

  #onUp = (): void => {
    if (this.#drag) {
      this.#drag = null;
      this.#events.onMoveEnd();
    }
    this.#pressed = null;
    this.#controls.enabled = true;
  };

  /** Where an item's x and y are in the scene, at any height. */
  #positionOf(target: NonNullable<Selection>): Vector3 {
    const object = this.#model.items.find((child) => {
      const other = child.userData.target as NonNullable<Selection>;
      return (
        other.kind === target.kind &&
        ('id' in other ? other.id : '') === ('id' in target ? target.id : '')
      );
    });
    return (object?.userData.anchor as Vector3 | undefined) ?? object!.position;
  }
}

function findTarget(object: Mesh['parent']): NonNullable<Selection> | null {
  for (let current = object; current; current = current.parent) {
    if (current.userData.target) return current.userData.target as NonNullable<Selection>;
  }
  return null;
}
