import {
  type BufferGeometry,
  Color,
  type Material,
  Mesh,
  MeshLambertMaterial,
  Vector3,
} from 'three';

/** Site coordinates (z up) to scene coordinates (y up). */
export const toScene = (x: number, y: number, z: number): Vector3 => new Vector3(x, z, -y);

export const paint = (color: string) => new MeshLambertMaterial({ color: new Color(color) });

/** A body that throws a shadow and receives shadows. */
export function solid(geometry: BufferGeometry, material: Material, x = 0, y = 0, z = 0): Mesh {
  const mesh = new Mesh(geometry, material);
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}
