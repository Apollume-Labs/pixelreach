import {
  BoxGeometry,
  type BufferGeometry,
  CapsuleGeometry,
  CylinderGeometry,
  Group,
  type Material,
  type Mesh,
  MeshLambertMaterial,
  SphereGeometry,
} from 'three';
import { paint, solid } from './solids';

/** The measures below are for a person of this height, in metres. */
const DRAWN_HEIGHT = 1.7;
/** A body is flatter from front to back than from side to side. */
const FLAT = 0.62;
const WAIST = { height: 0.85, radius: 0.178 };
const SHOULDER = { height: 1.35, radius: 0.225 };

const pipe = (top: number, bottom: number, length: number) =>
  new CylinderGeometry(top, bottom, length, 24);
const ball = (radius: number) => new SphereGeometry(radius, 20, 14);

/** A person in work clothes: helmet, vest with reflective bands, trousers and boots. */
export function createPerson(height: number, vestColor: string): Group {
  const group = new Group();
  const vest = paint(vestColor);
  const trousers = paint('#27304a');
  const boots = paint('#1a1c22');
  const shirt = paint('#3b465f');
  const skin = paint('#b98563');
  const helmet = paint('#fbfbf8');
  const band = new MeshLambertMaterial({ color: '#f4f5ea', emissive: '#55564c' });

  const put = (geometry: BufferGeometry, material: Material, x: number, y: number, z = 0): Mesh => {
    const mesh = solid(geometry, material, x, y, z);
    group.add(mesh);
    return mesh;
  };
  const putFlat = (geometry: BufferGeometry, material: Material, y: number) => {
    put(geometry, material, 0, y).scale.z = FLAT;
  };

  for (const side of [-1, 1]) {
    put(pipe(0.085, 0.062, 0.74), trousers, side * 0.088, 0.47).rotation.z = side * 0.02;
    put(new CapsuleGeometry(0.052, 0.13, 6, 14), boots, side * 0.1, 0.055, 0.045).rotation.x =
      Math.PI / 2;
    put(ball(0.075), vest, side * 0.185, 1.315);
    put(pipe(0.058, 0.05, 0.3), shirt, side * 0.232, 1.17).rotation.z = side * 0.13;
    put(ball(0.052), shirt, side * 0.252, 1.02);
    put(pipe(0.048, 0.038, 0.25), shirt, side * 0.258, 0.9, 0.03).rotation.x = -0.24;
    put(ball(0.045), skin, side * 0.26, 0.755, 0.065);
    for (const face of [-1, 1]) {
      put(new BoxGeometry(0.04, 0.24, 0.012), band, side * 0.1, 1.235, face * 0.123);
    }
  }

  const chest = SHOULDER.height - WAIST.height;
  putFlat(pipe(0.172, 0.165, 0.12), trousers, 0.83);
  putFlat(pipe(SHOULDER.radius, WAIST.radius, chest), vest, WAIST.height + chest / 2);
  putFlat(pipe(0.12, SHOULDER.radius, 0.075), vest, 1.385);
  for (const y of [0.96, 1.08]) {
    const share = (y - WAIST.height) / chest;
    const radius = WAIST.radius + share * (SHOULDER.radius - WAIST.radius) + 0.004;
    putFlat(pipe(radius + 0.003, radius, 0.045), band, y);
  }

  put(pipe(0.052, 0.06, 0.1), skin, 0, 1.44);
  put(ball(0.1), skin, 0, 1.55).scale.y = 1.14;
  put(new SphereGeometry(0.122, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2), helmet, 0, 1.578);
  put(pipe(0.142, 0.142, 0.014), helmet, 0, 1.582, 0.02).scale.z = 1.08;

  group.scale.setScalar(height / DRAWN_HEIGHT);
  return group;
}
