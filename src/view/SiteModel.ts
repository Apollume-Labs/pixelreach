import {
  DirectionalLight,
  Group,
  HemisphereLight,
  Mesh,
  MeshLambertMaterial,
  type Object3D,
  PlaneGeometry,
  Scene,
  Vector3,
} from 'three';
import type { Coverage } from '../core/coverage';
import type { Project } from '../core/types';
import type { Selection } from '../state/store';
import { createHeatmap } from './heatmap';
import type { Look } from './looks';
import {
  createBlock,
  createCamera,
  createGrid,
  createTarget,
  createZone,
  dispose,
  LAYER,
} from './objects';
import { toScene } from './solids';

/** The site as 3D objects with light, in one look. It knows nothing about the page. */
export class SiteModel {
  readonly scene = new Scene();
  readonly #look: Look;
  readonly #sun: DirectionalLight;
  readonly #fixed = new Group();
  readonly #heat = new Group();
  readonly #items = new Group();
  #size = { width: 0, depth: 0 };
  #top = 1;

  constructor(look: Look) {
    this.#look = look;
    this.#sun = new DirectionalLight('#ffffff', look.sun);
    this.#sun.castShadow = true;
    this.#sun.shadow.mapSize.set(2048, 2048);
    this.scene.add(
      new HemisphereLight('#ffffff', look.bounce, look.sky),
      this.#sun,
      this.#sun.target,
      this.#fixed,
      this.#heat,
      this.#items,
    );
  }

  destroy(): void {
    dispose(this.#items);
    dispose(this.#fixed);
    dispose(this.#heat);
    this.#sun.dispose();
  }

  get size(): Readonly<Project['site']> {
    return this.#size;
  }

  /** Height of the tallest thing on the site. */
  get top(): number {
    return this.#top;
  }

  /** What can be picked. Each has its `target` in `userData`. */
  get items(): Object3D[] {
    return this.#items.children;
  }

  /** The sample target is drawn in the direction in which it was measured. */
  setProject(project: Project, selection: Selection, turned: boolean): void {
    const { width, depth } = project.site;
    if (width !== this.#size.width || depth !== this.#size.depth) {
      this.#size = { width, depth };
      this.#buildGround();
    }
    this.#top = Math.max(
      2,
      ...project.blocks.map((b) => b.height),
      ...project.cameras.map((c) => c.height),
    );

    for (const child of [...this.#items.children]) dispose(child);
    const look = this.#look;
    const reach = Math.min(6, Math.max(1.2, Math.hypot(width, depth) * 0.1));
    const isSelected = (kind: string, id: string) =>
      selection?.kind === kind && 'id' in selection && selection.id === id;
    const add = (object: Group, target: NonNullable<Selection>) => {
      object.userData.target = target;
      this.#items.add(object);
    };
    for (const block of project.blocks) {
      add(createBlock(block, look, isSelected('block', block.id)), { kind: 'block', id: block.id });
    }
    for (const zone of project.zones) {
      add(createZone(zone, look, isSelected('zone', zone.id)), { kind: 'zone', id: zone.id });
    }
    for (const camera of project.cameras) {
      add(createCamera(camera, look, isSelected('camera', camera.id), reach), {
        kind: 'camera',
        id: camera.id,
      });
    }
    const probe = createTarget(project.target, look);
    probe.position.copy(toScene(project.probe.x, project.probe.y, 0));
    if (turned) probe.rotation.y = Math.PI / 2;
    add(probe, { kind: 'probe' });
    // Drawing would do this too, but an item can be pressed before the next drawing.
    this.#items.updateMatrixWorld(true);
  }

  /** Coverage of another site size is ignored, because it belongs to an older plan. */
  setCoverage(coverage: Coverage, site: Project['site']): void {
    if (site.width !== this.#size.width || site.depth !== this.#size.depth) return;
    this.#clearHeat();
    for (const patch of coverage.patches) {
      const mesh = createHeatmap(patch, this.#look);
      mesh.layers.set(LAYER.marks);
      this.#heat.add(mesh);
    }
  }

  #clearHeat(): void {
    for (const child of [...this.#heat.children]) dispose(child);
  }

  #buildGround(): void {
    for (const child of [...this.#fixed.children]) dispose(child);
    this.#clearHeat();
    const { width, depth } = this.#size;
    const middle = toScene(width / 2, depth / 2, 0);
    const flat = (wide: number, deep: number, color: string, height: number) => {
      const mesh = new Mesh(new PlaneGeometry(wide, deep), new MeshLambertMaterial({ color }));
      mesh.rotation.x = -Math.PI / 2;
      mesh.position.set(middle.x, height, middle.z);
      this.#fixed.add(mesh);
      return mesh;
    };
    flat(width, depth, this.#look.ground, 0).receiveShadow = true;
    if (this.#look.surroundings) flat(4000, 4000, this.#look.surroundings, -0.05);
    this.#fixed.add(createGrid(width, depth, this.#look));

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
}
