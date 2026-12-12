import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

// Batch stationary pieces by material while preserving dynamic groups (wheels,
// steering, etc.). This keeps the procedural car inexpensive on mobile GPUs.
export function mergeStatic(group, excluded = []) {
  group.updateMatrixWorld(true);
  const inverse = group.matrixWorld.clone().invert();
  const batches = new Map();
  group.traverse(object => {
    if (!object.isMesh || Array.isArray(object.material)) return;
    let parent = object.parent;
    while (parent && parent !== group) { if (excluded.includes(parent)) return; parent = parent.parent; }
    if (excluded.includes(object)) return;
    const key = object.material.uuid;
    if (!batches.has(key)) batches.set(key, { material: object.material, geometries: [], objects: [], cast: false, receive: false });
    const batch = batches.get(key);
    let geometry = object.geometry.clone();
    if (geometry.index) geometry = geometry.toNonIndexed();
    if (!geometry.getAttribute('uv')) geometry.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(geometry.getAttribute('position').count * 2), 2));
    geometry.applyMatrix4(inverse.clone().multiply(object.matrixWorld));
    const positions=geometry.getAttribute('position').array; if(positions.some(v=>!Number.isFinite(v))) { console.warn('Invalid geometry', object.geometry.type, object.material.color?.getHexString(), object.position.toArray(), object.quaternion.toArray(), object.geometry.getAttribute('position').array.slice(0,15), object.matrixWorld.elements); return; }
    batch.geometries.push(geometry); batch.objects.push(object); batch.cast ||= object.castShadow; batch.receive ||= object.receiveShadow;
  });
  for (const batch of batches.values()) {
    if (batch.objects.length < 2) { batch.geometries.forEach(g => g.dispose()); continue; }
    const merged = mergeGeometries(batch.geometries, false);
    batch.geometries.forEach(g => g.dispose());
    if (!merged) continue;
    const mesh = new THREE.Mesh(merged, batch.material); mesh.castShadow = batch.cast; mesh.receiveShadow = batch.receive;
    batch.objects.forEach(object => object.parent.remove(object)); group.add(mesh);
  }
}
