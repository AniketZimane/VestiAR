// Builds a 3D garment around the avatar from the chosen size's measurements.
import * as THREE from 'three';
import { loft, radii, skeleton, ARM_REST } from './body.js';

export const FIT_COLORS = { tight: '#d9362b', snug: '#e8912d', good: '#2f9e5b', loose: '#3b73d1', short: '#e8912d', long: '#3b73d1' };

// Garment radius never goes inside the body: tight fabric hugs the skin.
function wrap(circ, ratio, a, b, gap = .7) {
  const [ga, gb] = radii(circ, ratio);
  return [Math.max(ga, a + gap), Math.max(gb, b + gap)];
}

function colorAt(levels) { // levels: [[y, status]]
  const pts = levels.map(([y, s]) => [y, new THREE.Color(FIT_COLORS[s] ?? FIT_COLORS.good)]).sort((p, q) => p[0] - q[0]);
  return y => {
    if (y <= pts[0][0]) return pts[0][1];
    for (let i = 1; i < pts.length; i++) if (y <= pts[i][0])
      return pts[i - 1][1].clone().lerp(pts[i][1], (y - pts[i - 1][0]) / (pts[i][0] - pts[i - 1][0]));
    return pts.at(-1)[1];
  };
}

// Returns { root, pivots, anchorY }. pivots let AR mode move limbs.
export function buildGarment(garment, size, body, material, fit, heatmap) {
  const s = skeleton(body), y = s.y, spec = garment.sizes[size];
  const status = Object.fromEntries(fit.regions.map(r => [r.region, r.status]));
  const mat = heatmap ? new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .9, side: THREE.DoubleSide }) : material;
  const root = new THREE.Group(), pivots = {};
  const levels = garment.type === 'bottom'
    ? [[y.waist, status.waist], [y.hip, status.hip], [y.knee, status.hip], [y.ankle, status.inseam]]
    : [[y.shoulder, status.shoulder ?? status.chest], [y.chest, status.chest], [y.waist, status.waist ?? status.chest], [y.hip, status.hip ?? status.waist ?? status.chest]];
  const colorFn = heatmap ? colorAt(levels) : undefined;

  if (garment.type === 'bottom') {
    const [wa, wb] = wrap(spec.waist, .74, s.wa, s.wb, .6);
    const [ha, hb] = wrap(spec.hip, .72, s.ha, s.hb, .8);
    root.add(loft([{ y: y.crotch - 1, a: ha * .82, b: hb * .9 }, { y: y.hip, a: ha, b: hb }, { y: y.waist - 2, a: wa, b: wb }], mat, { colorFn }));
    const hem = Math.max(2, y.crotch - spec.inseam);
    const thigh = Math.max(spec.thigh / (2 * Math.PI), s.thighR + .6);
    for (const side of [-1, 1]) {
      const p = new THREE.Group(); p.position.set(side * s.legX, y.hip, 0);
      const ry = v => v - y.hip;
      const kneeR = Math.max(thigh * .72, s.thighR * .62 + .6);
      const rings = [[hem, kneeR * .85], [Math.max(hem + 1, y.knee), kneeR], [y.crotch, thigh], [y.hip, thigh * .95]];
      const cf = colorFn && (v => colorFn(v + y.hip));
      p.add(loft(rings.map(([v, r]) => ({ y: ry(v), a: r, b: r * 1.04 })), mat, { colorFn: cf }));
      root.add(p); pivots[side < 0 ? 'legL' : 'legR'] = p;
    }
    return { root, pivots, anchorY: y.hip };
  }

  const top = y.shoulder + 2.5;
  const hem = garment.type === 'dress' ? Math.max(y.knee * .8, top - spec.length) : Math.max(y.crotch - 8, top - spec.length);
  const [ca, cb] = wrap(spec.chest, .72, s.ca, s.cb, .9);
  const [wa, wb] = wrap(spec.waist, .74, s.wa, s.wb, .9);
  const [ha, hb] = wrap(spec.hip, .72, s.ha, s.hb, 1);
  const shA = Math.max(spec.shoulder / 2 - 1, s.shA + .8);
  const rings = [{ y: hem, a: ha, b: hb }];
  if (hem < y.hip) rings.push({ y: y.hip, a: garment.type === 'dress' ? Math.max(s.ha + 1, ha * .92) : ha, b: hb });
  if (hem < y.waist) rings.push({ y: y.waist, a: wa, b: wb });
  rings.push({ y: y.chest, a: ca, b: cb }, { y: y.shoulder - 3, a: shA, b: Math.max(cb * .9, s.cb * .85 + .9) },
    { y: top, a: s.shA * .7 + 1, b: s.cb * .66 + 1 }, { y: y.neck - .5, a: s.neckR + 1.2, b: s.neckR + 1.2 });
  root.add(loft(rings, mat, { colorFn }));

  const len = garment.sleeve === 'long' ? Math.min(spec.sleeve, s.armLen + 5) : spec.sleeve;
  const loose = garment.hood ? 2.5 : 1;
  for (const side of [-1, 1]) {
    const p = new THREE.Group();
    p.position.set(side * s.shoulderX, y.shoulder - s.armR, 0);
    p.rotation.z = side * ARM_REST;
    const r = s.armR + loose;
    const end = garment.sleeve === 'long' ? s.armR * .55 + loose : s.armR * .9 + loose;
    const cf = colorFn && (v => colorFn(Math.max(y.chest, y.shoulder + v * .2)));
    p.add(loft([{ y: -len, a: end, b: end }, { y: -len * .5, a: (r + end) / 2, b: (r + end) / 2 },
      { y: 0, a: r + .3, b: r + .3 }, { y: s.armR * .9 + 1, a: r * .5, b: r * .5 }], mat, { colorFn: cf }));
    root.add(p); pivots[side < 0 ? 'armL' : 'armR'] = p;
  }
  if (garment.hood) { // worn down, resting on the upper back
    const cf = colorFn && (() => colorFn(y.shoulder));
    const back = -(s.cb * .75 + 2);
    root.add(loft([{ y: y.shoulder - 16, a: .5, b: .5, z: back - 1 }, { y: y.shoulder - 11, a: s.neckR, b: 3, z: back - 1.5 },
      { y: y.shoulder - 2, a: s.neckR + 5, b: 4.5, z: back }, { y: y.neck, a: s.neckR + 2, b: 3, z: back + 3 }],
      mat, { colorFn: cf, caps: true }));
  }
  return { root, pivots, anchorY: y.shoulder };
}
