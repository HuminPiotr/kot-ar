// Task 1 skeleton: shows the cat standing still.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { CAT, CAMERA_FOV_DEG } from './config.js';

window.__kot = { ready: false };

const canvas = document.querySelector('#scene');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(CAMERA_FOV_DEG, 1, 0.01, 20);
scene.add(new THREE.HemisphereLight(0xffffff, 0x8e86b8, 2.2));
const sun = new THREE.DirectionalLight(0xffffff, 2.2);
sun.position.set(0.5, 1, 0.6);
scene.add(sun);

function resize() {
  const w = innerWidth, h = innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize);
resize();

new GLTFLoader().load(CAT.url, (gltf) => {
  const cat = gltf.scene;
  cat.traverse((o) => { if (o.isMesh && o.name !== CAT.lod) o.visible = false; });
  const box = new THREE.Box3().setFromObject(cat);
  const s = CAT.heightM / (box.max.y - box.min.y);
  cat.scale.setScalar(s);
  cat.position.set(0, -CAT.belowCameraM, -CAT.distanceM);
  camera.lookAt(0, -CAT.belowCameraM + CAT.heightM / 2, -CAT.distanceM);
  scene.add(cat);
  renderer.render(scene, camera);
  window.__kot.ready = true;
});
