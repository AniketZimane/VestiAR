// Live camera overlay: the 3D garment follows the tracked pose.
import * as THREE from 'three';
import { getDetector } from './pose.js';
import { addLights, disposeGroup } from './viewer.js';
import { skeleton } from './body.js';
import { LM } from './measure.js';

export function createAR(video, canvas, onStatus) {
  let renderer, scene, camera, stream, running = false, item, body, smooth;

  function setGarment(built, m) {
    if (!scene) return;
    if (item) disposeGroup(item.holder);
    const holder = new THREE.Group();
    built.root.position.y = -built.anchorY; // anchor point at holder origin
    holder.add(built.root); holder.visible = false; scene.add(holder);
    item = { ...built, holder }; body = m;
  }

  function place(lm, w, h) {
    // pixel coordinates, origin at the centre, y up
    const p = i => new THREE.Vector3((lm[i].x - .5) * w, (.5 - lm[i].y) * h, -lm[i].z * w);
    const mid = (a, b) => p(a).add(p(b)).multiplyScalar(.5);
    const sh = mid(LM.lSh, LM.rSh), hip = mid(LM.lHip, LM.rHip);
    const s = skeleton(body);
    const scale = Math.hypot(sh.x - hip.x, sh.y - hip.y) / (s.y.shoulder - s.y.hip);
    // Person's right shoulder appears on image left when facing the camera.
    const line = p(LM.lSh).sub(p(LM.rSh));
    const roll = Math.atan2(line.y, line.x), yaw = Math.atan2(-line.z, line.x);
    const isBottom = !item.pivots.armL;
    const anchor = isBottom ? hip : sh;
    smooth ??= { pos: anchor.clone(), scale, roll, yaw };
    smooth.pos.lerp(anchor, .5);
    smooth.scale += (scale - smooth.scale) * .3;
    smooth.roll += (roll - smooth.roll) * .4;
    smooth.yaw += (Math.max(-1, Math.min(1, yaw)) - smooth.yaw) * .2;
    item.holder.position.copy(smooth.pos);
    item.holder.scale.setScalar(smooth.scale);
    item.holder.rotation.set(0, smooth.yaw, smooth.roll, 'ZYX');
    // Limbs: rotate each pivot so it points from joint to joint.
    const aim = (pivot, a, b) => {
      if (!pivot) return;
      const d = p(b).sub(p(a));
      pivot.rotation.z = Math.atan2(d.x, -d.y) - smooth.roll;
    };
    aim(item.pivots.armL, LM.rSh, LM.rEl); aim(item.pivots.armR, LM.lSh, LM.lEl);
    aim(item.pivots.legL, LM.rHip, LM.rKnee); aim(item.pivots.legR, LM.lHip, LM.lKnee);
  }

  async function start() {
    onStatus('Starting camera…');
    stream = await navigator.mediaDevices.getUserMedia({ video: { width: 1280, height: 720, facingMode: 'user' } });
    video.srcObject = stream; await video.play();
    onStatus('Loading pose model…');
    const det = await getDetector('VIDEO');
    if (!renderer) {
      renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
      scene = new THREE.Scene(); addLights(scene);
      camera = new THREE.OrthographicCamera(-1, 1, 1, -1, -5000, 5000);
      camera.position.z = 1000;
    }
    const w = video.videoWidth, h = video.videoHeight;
    renderer.setSize(w, h, false);
    Object.assign(camera, { left: -w / 2, right: w / 2, top: h / 2, bottom: -h / 2 });
    camera.updateProjectionMatrix();
    running = true;
    let last = -1;
    const tick = () => {
      if (!running) return;
      if (item && video.currentTime !== last) {
        last = video.currentTime;
        const lm = det.detectForVideo(video, performance.now()).landmarks?.[0];
        const ok = lm && [LM.lSh, LM.rSh, LM.lHip, LM.rHip].every(i => (lm[i].visibility ?? 1) > .4);
        item.holder.visible = !!ok;
        if (ok) place(lm, w, h); else smooth = null;
        onStatus(ok ? '' : 'Step back until shoulders and hips are visible.');
        renderer.render(scene, camera);
      }
      requestAnimationFrame(tick);
    };
    return tick;
  }

  return {
    setGarment,
    async open(builder) { const tick = await start(); builder(); tick(); },
    stop() { running = false; smooth = null; stream?.getTracks().forEach(t => t.stop()); video.srcObject = null; renderer?.clear(); },
  };
}
