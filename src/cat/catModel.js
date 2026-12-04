// Loads the cat, keeps one LOD mesh, scales it to the wanted height and finds
// the bones the procedural layers (gaze, dangling) need.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

export async function loadCat({ url, heightM, lod }) {
  const gltf = await new GLTFLoader().loadAsync(url);
  const model = gltf.scene;
  const lodMeshes = [];
  model.traverse((o) => { if (o.isMesh && /LOD\d/i.test(o.name)) lodMeshes.push(o); });
  if (lodMeshes.some((m) => m.name === lod)) lodMeshes.forEach((m) => { m.visible = m.name === lod; });
  model.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.frustumCulled = false; } });

  model.updateMatrixWorld(true);
  const box = new THREE.Box3();
  model.traverse((o) => { if (o.isMesh && o.visible) box.expandByObject(o); });
  const size = box.getSize(new THREE.Vector3()), center = box.getCenter(new THREE.Vector3());
  const s = heightM / size.y;
  model.scale.setScalar(s);
  model.position.set(-center.x * s, -box.min.y * s, -center.z * s);

  const root = new THREE.Group(); // origin = between the paws on the ground
  root.add(model);

  const bones = { root, head: null, neck: null, legs: [], tail: [], ears: [] };
  model.traverse((o) => {
    if (!o.isBone || /^ik/i.test(o.name)) return;
    if (/^head$/i.test(o.name)) bones.head = o;
    else if (/^neck$/i.test(o.name)) bones.neck = o;
    else if (/tail/i.test(o.name)) bones.tail.push(o);
    else if (/ear/i.test(o.name)) bones.ears.push(o);
    else if (/(leg|thigh|shin|foot|paw)/i.test(o.name)) bones.legs.push(o);
  });
  return { root, clips: gltf.animations, bones };
}
