// Rotatable 3D preview.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

export function addLights(scene) {
  scene.add(new THREE.HemisphereLight(0xffffff, 0x555566, 1.6));
  const d = new THREE.DirectionalLight(0xffffff, 1.4); d.position.set(80, 200, 150); scene.add(d);
  const b = new THREE.DirectionalLight(0xffffff, .6); b.position.set(-100, 120, -150); scene.add(b);
}

export function disposeGroup(g) {
  g.traverse(o => {
    o.geometry?.dispose();
    if (o.material?.vertexColors) o.material.dispose(); // fabric materials are owned by app.js
  });
  g.removeFromParent();
}

export function createViewer(container) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  container.appendChild(renderer.domElement);
  const scene = new THREE.Scene(); addLights(scene);
  const floor = new THREE.GridHelper(200, 10, 0x999999, 0xcccccc); scene.add(floor);
  const camera = new THREE.PerspectiveCamera(32, 1, 1, 2000);
  camera.position.set(0, 110, 380);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.set(0, 90, 0); controls.minDistance = 100; controls.maxDistance = 700;
  const resize = () => {
    const { clientWidth: w, clientHeight: h } = container;
    if (!w || !h) return;
    renderer.setSize(w, h); camera.aspect = w / h; camera.updateProjectionMatrix();
  };
  new ResizeObserver(resize).observe(container); resize();
  renderer.setAnimationLoop(() => { controls.update(); renderer.render(scene, camera); });
  let current;
  return {
    show(group) { if (current) disposeGroup(current); current = group; scene.add(group); },
    view(angle) { const d = 380; camera.position.set(Math.sin(angle) * d, 110, Math.cos(angle) * d); },
  };
}
