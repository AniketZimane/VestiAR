// Parametric 3D avatar built from measurements. Units: cm, floor at y = 0.
import * as THREE from 'three';
import { ellipsePerimeter, DEFAULT_DEPTH } from './measure.js';

export function radii(circ, depthRatio) {
  const a = circ / ellipsePerimeter(1, depthRatio);
  return [a, a * depthRatio];
}

// rings: [{y, a, b, x?, z?}] ordered bottom -> top. colorFn(y) optional.
export function loft(rings, material, { segments = 48, caps = false, colorFn, start = 0, arc = Math.PI * 2 } = {}) {
  const pos = [], uv = [], col = [], idx = [];
  let v = 0, prevY = rings[0].y;
  for (const r of rings) {
    v += Math.abs(r.y - prevY); prevY = r.y;
    const per = ellipsePerimeter(Math.max(r.a, .1), Math.max(r.b, .1));
    for (let s = 0; s <= segments; s++) {
      const t = start + arc * s / segments;
      pos.push((r.x ?? 0) + r.a * Math.sin(t), r.y, (r.z ?? 0) + r.b * Math.cos(t));
      uv.push(per * (arc / (Math.PI * 2)) * s / segments / 10, v / 10); // 1 UV = 10 cm
      if (colorFn) col.push(...colorFn(r.y).toArray());
    }
  }
  const row = segments + 1;
  for (let i = 0; i < rings.length - 1; i++)
    for (let s = 0; s < segments; s++) {
      const p = i * row + s;
      idx.push(p, p + 1, p + row, p + 1, p + row + 1, p + row);
    }
  if (caps) for (const [i, flip] of [[0, true], [rings.length - 1, false]]) {
    const r = rings[i], c = pos.length / 3;
    pos.push(r.x ?? 0, r.y, r.z ?? 0); uv.push(0, 0); if (colorFn) col.push(...colorFn(r.y).toArray());
    for (let s = 0; s < segments; s++) {
      const p = i * row + s;
      flip ? idx.push(c, p + 1, p) : idx.push(c, p, p + 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  if (colorFn) g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx); g.computeVertexNormals();
  return new THREE.Mesh(g, material);
}

// Key heights and radii shared by the avatar and the garments.
export function skeleton(m) {
  const H = m.height;
  const y = { ankle: .045 * H, knee: .285 * H, crotch: Math.min(.5 * H, Math.max(.4 * H, m.inseam)),
    hip: .525 * H, waist: .625 * H, chest: .72 * H, shoulder: .805 * H, neck: .845 * H, chin: .87 * H, top: H };
  const [ca, cb] = radii(m.chest, DEFAULT_DEPTH.chest);
  const [wa, wb] = radii(m.waist, DEFAULT_DEPTH.waist);
  const [ha, hb] = radii(m.hip, DEFAULT_DEPTH.hip);
  const armR = m.chest * .052, legX = ha * .48, thighR = Math.min(ha * .5, m.hip * .093);
  const shA = Math.max(m.shoulder / 2 - armR * .55, ca * .95);
  return { y, ca, cb, wa, wb, ha, hb, shA, armR, legX, thighR, armLen: m.arm,
    shoulderX: m.shoulder / 2 - armR * .35, neckR: m.chest * .06 };
}

export const ARM_REST = 0.3; // radians away from the body (A-pose)

export function buildBody(m) {
  const s = skeleton(m), y = s.y;
  const skin = new THREE.MeshStandardMaterial({ color: 0xc8a08a, roughness: .75, side: THREE.DoubleSide });
  const g = new THREE.Group();
  g.add(loft([
    { y: y.crotch - 1, a: s.ha * .7, b: s.hb * .75 }, { y: y.hip, a: s.ha, b: s.hb }, { y: y.waist, a: s.wa, b: s.wb },
    { y: y.chest, a: s.ca, b: s.cb }, { y: y.shoulder - 3, a: s.shA, b: s.cb * .85 },
    { y: y.shoulder + 1.5, a: s.shA * .72, b: s.cb * .65 }, { y: y.neck, a: s.neckR, b: s.neckR },
    { y: y.chin + 1, a: s.neckR * .92, b: s.neckR * .92 }], skin, { caps: true }));
  const head = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 24), skin);
  const hh = (y.top - y.chin) / 2;
  head.scale.set(hh * .72, hh, hh * .82); head.position.y = y.chin + hh; g.add(head);
  for (const side of [-1, 1]) {
    g.add(loft([
      { y: 1, x: side * s.legX, z: 3, a: 4.5, b: 8 }, { y: y.ankle, x: side * s.legX, a: s.thighR * .4, b: s.thighR * .4 },
      { y: y.knee * .72, x: side * s.legX, a: s.thighR * .62, b: s.thighR * .65 },
      { y: y.knee, x: side * s.legX, a: s.thighR * .6, b: s.thighR * .62 },
      { y: y.crotch, x: side * s.legX, a: s.thighR, b: s.thighR * 1.05 },
      { y: y.hip, x: side * s.legX * .9, a: s.thighR * .9, b: s.thighR }], skin, { caps: true }));
    const arm = new THREE.Group();
    arm.position.set(side * s.shoulderX, y.shoulder - s.armR, 0);
    arm.rotation.z = side * ARM_REST;
    const L = s.armLen, r = s.armR;
    arm.add(loft([
      { y: -L - 14, a: r * .25, b: r * .5 }, { y: -L - 5, a: r * .4, b: r * .65 }, { y: -L, a: r * .48, b: r * .48 },
      { y: -L * .7, a: r * .72, b: r * .72 }, { y: -L * .48, a: r * .7, b: r * .7 },
      { y: -L * .2, a: r * .93, b: r * .93 }, { y: 0, a: r, b: r }, { y: r * .7, a: r * .55, b: r * .55 }], skin, { caps: true }));
    g.add(arm);
  }
  return g;
}
