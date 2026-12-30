import * as THREE from 'three';
import { meshVolume } from '@/lib/quantities';

/**
 * Approximate volume of one mesh in world space, m³, or undefined if the
 * geometry cannot support an honest answer.
 *
 * The signed-tetrahedron sum is only valid for closed geometry. Open or
 * self-intersecting meshes — common in exported models — produce a number that
 * looks fine and is wrong, so anything exceeding its own bounding box is
 * rejected rather than reported.
 */
export function approximateVolume(mesh: THREE.Mesh): number | undefined {
  const geom = mesh.geometry;
  const pos = geom.getAttribute('position');
  if (!pos) return undefined;
  mesh.updateWorldMatrix(true, false);
  const matrix = mesh.matrixWorld;
  const v = new THREE.Vector3();

  const volume = meshVolume(
    pos.array as ArrayLike<number>,
    geom.index ? (geom.index.array as ArrayLike<number>) : null,
    (out, i) => {
      v.fromBufferAttribute(pos, i).applyMatrix4(matrix);
      out[0] = v.x;
      out[1] = v.y;
      out[2] = v.z;
    },
  );

  geom.computeBoundingBox();
  const bb = geom.boundingBox;
  if (!bb) return undefined;
  const size = bb.getSize(new THREE.Vector3()).applyMatrix4(
    new THREE.Matrix4().extractRotation(matrix),
  );
  const bboxVolume = Math.abs(size.x * size.y * size.z);
  if (!Number.isFinite(volume) || volume <= 0) return undefined;
  if (bboxVolume > 0 && volume > bboxVolume * 1.05) return undefined;
  return volume;
}
