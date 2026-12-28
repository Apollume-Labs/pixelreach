import {
  DirectionalLight,
  Group,
  HemisphereLight,
  Mesh,
  MeshLambertMaterial,
  PCFShadowMap,
  PerspectiveCamera,
  Plane,
  PlaneGeometry,
  Raycaster,
  Scene,
  Vector2,
  Vector3,
  WebGLRenderer,
} from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import type { Coverage } from '../core/coverage';
import type { Point, Project } from '../core/types';
import type { Selection } from '../state/store';
import { createHeatmap } from './heatmap';
import {
  COLORS,
  createBlock,
  createCamera,
  createGrid,
  createTarget,
  createZone,
  dispose,
  LAYER,
  toScene,
} from './objects';

export interface SceneEvents {
  onSelect: (selection: Selection) => void;
  onMove: (target: NonNullable<Selection>, to: Point) => void;
  onMoveEnd: () => void;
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

/** The 3D model of the site. It draws only when something has changed. */
export class SiteScene {
  readonly scene = new Scene();
  readonly #renderer: WebGLRenderer;
  readonly #eye = new PerspectiveCamera(EYE_FOV, 1, 0.5, 3000);
  readonly #controls: OrbitControls;
  readonly #events: SceneEvents;
  readonly #container: HTMLElement;
  readonly #resize: ResizeObserver;
  readonly #items = new Group();
  readonly #sun = new DirectionalLight('#ffffff', 2.1);
  readonly #heat = new Group();
  #ground: Mesh | null = null;
  #fixed = new Group();
  #size = { width: 0, depth: 0 };
  #top = 1;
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
    this.scene.add(new HemisphereLight('#ffffff', '#b9bec6', 2.1));
    this.#sun.castShadow = true;
    this.#sun.shadow.mapSize.set(2048, 2048);
    this.scene.add(this.#sun, this.#sun.target, this.#fixed, this.#heat, this.#items);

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
    dispose(this.#items);
    dispose(this.#fixed);
    dispose(this.#heat);
    this.#renderer.dispose();
    this.#renderer.domElement.remove();
  }

  requestDraw = (): void => {
    this.#frame ||= requestAnimationFrame(() => {
      this.#frame = 0;
      this.#draw();
    });
  };

  /** The sample target is drawn in the direction in which it was measured. */
  setProject(project: Project, selection: Selection, turned: boolean): void {
    const { width, depth } = project.site;
    if (width !== this.#size.width || depth !== this.#size.depth) {
      this.#size = { width, depth };
      this.#buildGround();
      this.#movedByPerson = false;
    }
    this.#top = Math.max(
      2,
      ...project.blocks.map((b) => b.height),
      ...project.cameras.map((c) => c.height),
    );

    for (const child of [...this.#items.children]) dispose(child);
    const reach = Math.min(6, Math.max(1.2, Math.hypot(width, depth) * 0.1));
    const isSelected = (kind: string, id: string) =>
      selection?.kind === kind && 'id' in selection && selection.id === id;
    const add = (object: Group, target: NonNullable<Selection>) => {
      object.userData.target = target;
      this.#items.add(object);
    };
    for (const block of project.blocks) {
      add(createBlock(block, isSelected('block', block.id)), { kind: 'block', id: block.id });
    }
    for (const zone of project.zones) {
      add(createZone(zone, isSelected('zone', zone.id)), { kind: 'zone', id: zone.id });
    }
    for (const camera of project.cameras) {
      add(createCamera(camera, isSelected('camera', camera.id), reach), {
        kind: 'camera',
        id: camera.id,
      });
    }
    const probe = createTarget(project.target);
    probe.position.copy(toScene(project.probe.x, project.probe.y, 0));
    if (turned) probe.rotation.y = Math.PI / 2;
    add(probe, { kind: 'probe' });
    if (!this.#movedByPerson) this.#fit();
    this.requestDraw();
  }

  setCoverage(coverage: Coverage, site: Project['site']): void {
    if (site.width !== this.#size.width || site.depth !== this.#size.depth) return;
    this.#clearHeat();
    for (const patch of coverage.patches) {
      const mesh = createHeatmap(patch);
      mesh.layers.set(LAYER.marks);
      this.#heat.add(mesh);
    }
    this.requestDraw();
  }

  #clearHeat(): void {
    for (const child of [...this.#heat.children]) dispose(child);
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

  /** A picture of the current view, for the report. */
  snapshot(): string {
    this.#draw();
    return this.#renderer.domElement.toDataURL('image/png');
  }

  #draw(): void {
    // Before the first project there is no distance yet, and a near plane of 0 breaks the lens.
    if (this.#size.width === 0) return;
    // Near and far follow the distance, or flat layers flicker on large sites.
    const distance = this.#controls.getDistance();
    this.#eye.near = distance * 0.02;
    this.#eye.far = distance * 10 + 1000;
    this.#eye.updateProjectionMatrix();
    this.scene.background = null;
    this.#renderer.render(this.scene, this.#eye);
  }

  #buildGround(): void {
    for (const child of [...this.#fixed.children]) dispose(child);
    this.#clearHeat();
    const { width, depth } = this.#size;
    const middle = toScene(width / 2, depth / 2, 0);
    const flat = <T extends Mesh>(mesh: T, height: number, layer: number): T => {
      mesh.rotation.x = -Math.PI / 2;
      mesh.position.set(middle.x, height, middle.z);
      mesh.layers.set(layer);
      return mesh;
    };
    this.#ground = flat(
      new Mesh(new PlaneGeometry(width, depth), new MeshLambertMaterial({ color: COLORS.ground })),
      0,
      LAYER.world,
    );
    this.#ground.receiveShadow = true;
    const surroundings = flat(
      new Mesh(new PlaneGeometry(4000, 4000), new MeshLambertMaterial({ color: '#bcc0c3' })),
      -0.05,
      LAYER.cameraOnly,
    );
    this.#fixed.add(this.#ground, surroundings, createGrid(width, depth));

    const span = Math.hypot(width, depth) / 2 + 5;
    this.#sun.target.position.copy(middle);
    this.#sun.position.copy(middle).add(new Vector3(-0.55, 1.2, 0.45).multiplyScalar(span * 1.6));
    const { camera } = this.#sun.shadow;
    camera.left = camera.bottom = -span;
    camera.right = camera.top = span;
    camera.far = span * 5;
    camera.updateProjectionMatrix();
    this.#sun.shadow.normalBias = span * 0.002;
  }

  /** Moves the eye back until every corner of the site is in the picture. */
  #fit(): void {
    const { width, depth } = this.#size;
    if (width === 0 || this.#eye.aspect <= 0) return;
    const middle = toScene(width / 2, depth / 2, 0);
    const from = this.#fromAbove ? VIEW_FROM_ABOVE : VIEW_FROM;
    const top = this.#fromAbove ? 0 : this.#top;
    this.#eye.fov = this.#fromAbove ? EYE_FOV_ABOVE : EYE_FOV;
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
    for (const hit of ray.intersectObjects(this.#items.children, true)) {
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
    const object = this.#items.children.find((child) => {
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
