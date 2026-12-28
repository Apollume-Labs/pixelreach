import {
  BoxGeometry,
  BufferGeometry,
  CylinderGeometry,
  DoubleSide,
  EdgesGeometry,
  Float32BufferAttribute,
  Group,
  LineBasicMaterial,
  LineLoop,
  LineSegments,
  type Material,
  Mesh,
  MeshBasicMaterial,
  type Object3D,
  SphereGeometry,
  type Texture,
} from 'three';
import { createLens, verticalFov } from '../core/optics';
import type { Block, Camera, Target, Zone } from '../core/types';
import { DEG } from '../core/vec';
import type { Look } from './looks';
import { createPerson } from './person';
import { paint, solid, toScene } from './solids';

/** Layers: what is really on the site, and planning marks. */
export const LAYER = { world: 0, marks: 1 } as const;

const onLayer = <T extends Object3D>(object: T, layer: number): T => {
  object.traverse((child) => child.layers.set(layer));
  return object;
};

export function createBlock(block: Block, look: Look, selected: boolean): Group {
  const group = new Group();
  const geometry = new BoxGeometry(block.width, block.height, block.depth);
  const material = paint(look.block);
  // A camera that ends up inside a block should see its walls, not look through them.
  material.side = DoubleSide;
  group.add(solid(geometry, material));
  const edges = new LineSegments(
    new EdgesGeometry(geometry),
    new LineBasicMaterial({ color: selected ? look.ink : look.blockEdge }),
  );
  group.add(onLayer(edges, LAYER.marks));
  group.position.copy(toScene(block.x, block.y, block.height / 2));
  group.rotation.y = block.angle * DEG;
  return group;
}

export function createZone(zone: Zone, look: Look, selected: boolean): Group {
  const group = new Group();
  const y = 0.04;
  const corners = [
    toScene(zone.x, zone.y, y),
    toScene(zone.x + zone.width, zone.y, y),
    toScene(zone.x + zone.width, zone.y + zone.depth, y),
    toScene(zone.x, zone.y + zone.depth, y),
  ];
  group.userData.anchor = corners[0];
  group.add(
    new LineLoop(
      new BufferGeometry().setFromPoints(corners),
      new LineBasicMaterial({ color: selected ? look.ink : look.mark }),
    ),
  );
  return onLayer(group, LAYER.marks);
}

/** A camera body, its pole and the shape of what it sees. */
export function createCamera(camera: Camera, look: Look, selected: boolean, reach: number): Group {
  const group = new Group();
  const lens = createLens(camera);
  const at = toScene(camera.x, camera.y, camera.height);
  group.userData.anchor = at;
  const tangentX = Math.tan((camera.fov * DEG) / 2);
  const tangentY = Math.tan((verticalFov(camera) * DEG) / 2);
  // Keep the drawn frame the same size for wide and narrow lenses.
  const length = reach / Math.hypot(1, tangentX, tangentY);
  const corner = (sx: number, sy: number) => {
    const part = (axis: 0 | 1 | 2) =>
      lens.position[axis] +
      length *
        (lens.forward[axis] + sx * tangentX * lens.right[axis] + sy * tangentY * lens.up[axis]);
    return toScene(part(0), part(1), part(2));
  };
  const corners = [corner(-1, 1), corner(1, 1), corner(1, -1), corner(-1, -1)] as const;
  const points = corners.flatMap((c, i) => [at, c, c, corners[(i + 1) % 4]!]);
  const color = selected ? look.ink : look.mark;
  group.add(
    new LineSegments(new BufferGeometry().setFromPoints(points), new LineBasicMaterial({ color })),
  );
  const sides = corners.flatMap((c, i) => [at, c, corners[(i + 1) % 4]!]);
  group.add(
    new Mesh(
      new BufferGeometry().setFromPoints(sides),
      new MeshBasicMaterial({
        color: look.ink,
        transparent: true,
        opacity: look.viewFill,
        side: DoubleSide,
        depthWrite: false,
      }),
    ),
  );
  const pole = new Mesh(
    new CylinderGeometry(0.04, 0.04, camera.height, 8),
    new MeshBasicMaterial({ color }),
  );
  pole.position.copy(toScene(camera.x, camera.y, camera.height / 2));
  group.add(pole);
  const body = new Mesh(
    new SphereGeometry(reach * 0.055, 20, 14),
    new MeshBasicMaterial({ color }),
  );
  body.position.copy(at);
  group.add(body);
  return onLayer(group, LAYER.marks);
}

function createWheels(group: Group, length: number, width: number, radius: number): void {
  const rubber = paint('#1b1d22');
  for (const x of [-length * 0.31, length * 0.31]) {
    for (const z of [-width / 2 + 0.1, width / 2 - 0.1]) {
      const wheel = solid(new CylinderGeometry(radius, radius, 0.2, 18), rubber, x, radius, z);
      wheel.rotation.x = Math.PI / 2;
      group.add(wheel);
    }
  }
}

/** The sample target, about as large as the box that the calculations use. */
export function createTarget(target: Target, look: Look): Group {
  const { length, width, height } = target;
  const group = new Group();
  const body = paint(look.signal);
  const glass = paint('#2a313d');
  if (target.kind === 'person') {
    group.add(createPerson(height, look.signal));
  } else if (target.kind === 'car') {
    const low = height * 0.42;
    group.add(solid(new BoxGeometry(length, low, width), body, 0, height * 0.19 + low / 2, 0));
    group.add(
      solid(
        new BoxGeometry(length * 0.5, height * 0.39, width * 0.86),
        glass,
        -length * 0.04,
        height * 0.805,
        0,
      ),
    );
    createWheels(group, length, width, height * 0.21);
  } else if (target.kind === 'truck') {
    group.add(
      solid(
        new BoxGeometry(length * 0.78, height * 0.74, width),
        body,
        -length * 0.11,
        height * 0.63,
        0,
      ),
      solid(
        new BoxGeometry(length * 0.17, height * 0.62, width * 0.94),
        glass,
        length * 0.4,
        height * 0.45,
        0,
      ),
    );
    createWheels(group, length, width, height * 0.13);
  } else if (target.kind === 'bicycle') {
    const rubber = paint('#1b1d22');
    for (const x of [-length * 0.3, length * 0.3]) {
      const wheel = solid(new CylinderGeometry(0.33, 0.33, 0.05, 24), rubber, x, 0.33, 0);
      wheel.rotation.x = Math.PI / 2;
      group.add(wheel);
    }
    group.add(solid(new BoxGeometry(length * 0.55, 0.06, 0.05), rubber, 0, 0.6, 0));
    const rider = createPerson(height * 0.72, look.signal);
    rider.position.y = height * 0.28;
    group.add(rider);
  } else {
    group.add(solid(new BoxGeometry(length, height, width), body, 0, height / 2, 0));
  }
  return group;
}

/** Lines on the ground every few metres, to make distance readable. */
export function createGrid(width: number, depth: number, look: Look): LineSegments {
  const step = Math.max(width, depth) > 120 ? 20 : Math.max(width, depth) > 25 ? 5 : 1;
  const points: number[] = [];
  const line = (x1: number, y1: number, x2: number, y2: number) => {
    for (const p of [toScene(x1, y1, 0.012), toScene(x2, y2, 0.012)]) points.push(p.x, p.y, p.z);
  };
  for (let x = step; x < width; x += step) line(x, 0, x, depth);
  for (let y = step; y < depth; y += step) line(0, y, width, y);
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(points, 3));
  return onLayer(
    new LineSegments(geometry, new LineBasicMaterial({ color: look.grid })),
    LAYER.marks,
  );
}

/** Frees what an object holds in graphics memory. */
export function dispose(object: Object3D): void {
  object.removeFromParent();
  object.traverse((child) => {
    if (child instanceof Mesh || child instanceof LineSegments || child instanceof LineLoop) {
      (child.geometry as BufferGeometry).dispose();
      const materials = ([] as Material[]).concat(child.material as Material | Material[]);
      for (const material of materials) {
        if ('map' in material) (material.map as Texture | null)?.dispose();
        material.dispose();
      }
    }
  });
}
