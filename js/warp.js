// Our own garment try-on algorithm (no external service).
//  1. analyse(): find collar, shoulders, underarms, sleeves/legs and hem in the garment cut-out
//  2. buildMesh(): pin those points to the body pose, sized from real measurements
//  3. render(): warp triangle by triangle, shade from the photo, keep face/hair/forearms in front
// Pure functions on {data, width, height} pixels, so they are unit-testable.

const alpha = (g, x, y) => g.data[(y * g.width + x) * 4 + 3];

// Opaque runs [start, end] in row y.
function runs(g, y) {
  const out = []; let s = -1;
  for (let x = 0; x <= g.width; x++) {
    const on = x < g.width && alpha(g, x, y) > 127;
    if (on && s < 0) s = x;
    if (!on && s >= 0) { if (x - s > 2) out.push([s, x - 1]); s = -1; }
  }
  return out;
}
const span = r => r.length ? [r[0][0], r.at(-1)[1]] : null;
const rowAt = (g, f) => Math.min(g.height - 1, Math.max(0, Math.round(f * (g.height - 1))));
const firstY = (g, x) => { for (let y = 0; y < g.height; y++) if (alpha(g, x, y) > 127) return y; return 0; };

function sleeve(g, shoulder, armpit, side) { // side: -1 image-left, 1 image-right
  const pts = [];
  for (let y = 0; y < g.height; y += 2) for (let x = 0; x < g.width; x += 2)
    if ((x - armpit.x) * side > 3 && alpha(g, x, y) > 127) pts.push([x, y, Math.hypot(x - shoulder.x, y - shoulder.y)]);
  if (pts.length < g.width * g.height * .002) return null;
  pts.sort((a, b) => b[2] - a[2]);
  const far = pts.slice(0, Math.max(5, Math.round(pts.length * .08)));
  const cuff = { x: far.reduce((s, p) => s + p[0], 0) / far.length, y: far.reduce((s, p) => s + p[1], 0) / far.length };
  const dx = cuff.x - shoulder.x, dy = cuff.y - shoulder.y, len = Math.hypot(dx, dy) || 1;
  const across = far.map(p => (p[0] - cuff.x) * -dy / len + (p[1] - cuff.y) * dx / len);
  return { cuff, length: len, cuffWidth: Math.max(8, Math.max(...across) - Math.min(...across)) };
}

export function analyse(g, type) {
  const H = g.height;
  if (type === 'bottom') {
    const waist = span(runs(g, rowAt(g, .03))), hem = runs(g, rowAt(g, .96));
    if (!waist) throw new Error('Could not read the garment shape.');
    let crotch = .38;
    for (let f = .15; f < .8; f += .01) if (runs(g, rowAt(g, f)).length >= 2) { crotch = f; break; }
    const hip = span(runs(g, rowAt(g, crotch * .7))) ?? waist;
    const two = hem.length >= 2;
    const legs = two ? [hem[0], hem.at(-1)] : [[hip[0], (hip[0] + hip[1]) / 2], [(hip[0] + hip[1]) / 2, hip[1]]]; // skirt
    return { type, waist, hip, hipY: rowAt(g, crotch * .7), crotchY: rowAt(g, crotch), legs, hemY: H - 1, skirt: !two };
  }
  const mid = g.width / 2;
  const central = f => runs(g, rowAt(g, f)).find(([a, b]) => a <= mid && b >= mid) ?? span(runs(g, rowAt(g, f)));
  const body = central(type === 'dress' ? .42 : .75);
  if (!body) throw new Error('Could not read the garment shape.');
  const [l, r] = body, w = r - l;
  const corner = x => ({ x, y: firstY(g, Math.round(Math.max(0, Math.min(g.width - 1, x)))) });
  const shoulders = [corner(l + w * .04), corner(r - w * .04)];
  // underarm: lowest row near the top where the garment is clearly wider than the body
  let armY = 0;
  for (let y = 0; y < H * .6; y++) { const s = span(runs(g, y)); if (s && s[1] - s[0] > w * 1.15) armY = y; }
  const maxArm = shoulders[0].y + w * .6;
  if (!armY || armY > maxArm) armY = Math.round(shoulders[0].y + w * .45);
  armY = Math.min(H - 2, armY);
  const armpits = [{ x: l, y: armY }, { x: r, y: armY }];
  const hemY = H - 1, hem = span(runs(g, rowAt(g, .97))) ?? body;
  return { type, body, shoulders, armpits, hemY, hem: [Math.max(hem[0], l - w * .25), Math.min(hem[1], r + w * .25)],
    sleeves: [sleeve(g, shoulders[0], armpits[0], -1), sleeve(g, shoulders[1], armpits[1], 1)] };
}

const lerp = (a, b, t) => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
const add = (p, v, k) => ({ x: p.x + v.x * k, y: p.y + v.y * k });
const unit = (a, b) => { const d = Math.hypot(b.x - a.x, b.y - a.y) || 1; return { x: (b.x - a.x) / d, y: (b.y - a.y) / d }; };

// Triangles between two rows of matching points.
function strip(out, srcA, dstA, srcB, dstB) {
  for (let i = 0; i + 1 < srcA.length; i++) {
    out.push({ src: [srcA[i], srcA[i + 1], srcB[i]], dst: [dstA[i], dstA[i + 1], dstB[i]] });
    out.push({ src: [srcA[i + 1], srcB[i + 1], srcB[i]], dst: [dstA[i + 1], dstB[i + 1], dstB[i]] });
  }
}

// lm: pose landmarks. ease: garment girth / body girth (below 1 = tight).
export function buildMesh(info, lm, w, h, { ease = 1.1, widthScale = 1, lengthScale = 1 } = {}) {
  const P = i => ({ x: lm[i].x * w, y: lm[i].y * h });
  const mid = (a, b) => lerp(a, b, .5), dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  // image-left side of a front view is the person's right: landmarks 12, 14, 16, 24...
  const sh = [P(12), P(11)], hip = [P(24), P(23)];
  const shC = mid(...sh), hipC = mid(...hip), torso = dist(shC, hipC), shW = dist(...sh);
  const down = unit(shC, hipC), right = { x: down.y, y: -down.x };
  const k = ease * widthScale, tris = [];
  const at = (t, half) => { const c = add(shC, down, torso * t); return [add(c, right, -half), add(c, right, half)]; };
  const row = (a, b, y) => [0, .25, .5, .75, 1].map(t => ({ x: a + (b - a) * t, y }));
  const fan = ([a, b]) => [0, .25, .5, .75, 1].map(t => lerp(a, b, t));

  if (info.type === 'bottom') {
    const hipHalf = Math.max(dist(...hip) * .95, shW * .5) * k;
    const scale = hipHalf * 2 / (info.hip[1] - info.hip[0]); // garment pixels -> photo pixels
    const waist = at(.8, hipHalf * .85), seat = at(1.02, hipHalf), crotch = at(1.2, hipHalf * .95);
    strip(tris, row(...info.waist, 0), fan(waist), row(...info.hip, info.hipY), fan(seat));
    strip(tris, row(...info.hip, info.hipY), fan(seat), row(...info.hip, info.crotchY), fan(crotch));
    [[P(24), P(26), P(28), 0], [P(23), P(25), P(27), 1]].forEach(([hp, knee, ankle, i]) => {
      const [x0, x1] = info.legs[i], inner = (info.hip[0] + info.hip[1]) / 2;
      const top = i ? [inner, info.hip[1]] : [info.hip[0], inner];
      // same scale as the waist, so shorts stay shorts and full length reaches the ankle
      const thigh = dist(hp, knee), shin = dist(knee, ankle);
      const reach = Math.min(thigh + shin * 1.03, torso * .2 + (info.hemY - info.crotchY) * scale * lengthScale);
      const end = reach > thigh ? lerp(knee, ankle, (reach - thigh) / shin) : lerp(hp, knee, reach / thigh);
      const topDst = i ? [mid(...crotch), crotch[1]] : [crotch[0], mid(...crotch)];
      const half = hipHalf * .36, endDst = info.skirt ? [add(end, right, i ? 0 : -hipHalf), add(end, right, i ? hipHalf : 0)] : [add(end, right, -half), add(end, right, half)];
      const two = [0, 1];
      strip(tris, two.map(j => ({ x: top[j], y: info.crotchY })), topDst, two.map(j => ({ x: j ? x1 : x0, y: info.hemY })), endDst);
    });
    return tris;
  }

  const [l, r] = info.body, bw = r - l;
  const half = shW * .66 * k;
  const pxPerSrc = half * 2 / bw; // garment pixels -> photo pixels
  const sy = info.shoulders[0].y, ay = info.armpits[0].y;
  const srcLen = info.hemY - sy;
  const len = srcLen * pxPerSrc * lengthScale;
  const shoulderDst = at(-.12, shW * .58 * Math.max(.95, Math.min(1.15, k)) * widthScale);
  const armDst = at(.3, half);
  // collar row, shoulder row, underarm row, hem row
  const collarSrc = row(info.shoulders[0].x, info.shoulders[1].x, 0);
  const collarDst = fan(at(-.12 - sy * pxPerSrc / torso, shW * .58 * widthScale));
  const shoulderSrc = row(info.shoulders[0].x, info.shoulders[1].x, sy);
  if (sy > 1) strip(tris, collarSrc, collarDst, shoulderSrc, fan(shoulderDst));
  strip(tris, shoulderSrc, fan(shoulderDst), row(l, r, ay), fan(armDst));
  const hemT = -.12 + len / torso, hemHalf = half * (info.hem[1] - info.hem[0]) / bw;
  const waistT = Math.min(.75, (.3 + hemT) / 2), waistSy = ay + (info.hemY - ay) * (waistT - .3) / Math.max(.05, hemT - .3);
  strip(tris, row(l, r, ay), fan(armDst), row(l, r, waistSy), fan(at(waistT, half * .97)));
  strip(tris, row(l, r, waistSy), fan(at(waistT, half * .97)), row(...info.hem, info.hemY), fan(at(hemT, hemHalf)));

  info.sleeves.forEach((s, i) => {
    if (!s) return;
    const [elbow, wrist] = i ? [P(13), P(15)] : [P(14), P(16)], shoulder = shoulderDst[i];
    const upper = dist(shoulder, elbow), lower = dist(elbow, wrist);
    const reach = Math.min(upper + lower, s.length * pxPerSrc * lengthScale);
    const points = reach <= upper ? [lerp(shoulder, elbow, reach / upper)] : [elbow, lerp(elbow, wrist, (reach - upper) / lower)];
    const dirSrc = unit(info.shoulders[i], s.cuff), nSrc = { x: -dirSrc.y, y: dirSrc.x };
    const toPit = { x: info.armpits[i].x - info.shoulders[i].x, y: info.armpits[i].y - info.shoulders[i].y };
    const flip = Math.sign(nSrc.x * toPit.x + nSrc.y * toPit.y) || 1; // normal pointing to the underarm side
    let prevSrc = [info.shoulders[i], info.armpits[i]], prevDst = [shoulder, armDst[i]], from = shoulder;
    points.forEach((p, n) => {
      const last = n === points.length - 1, f = last ? 1 : upper / reach;
      const c = lerp(info.shoulders[i], s.cuff, f), sw = s.cuffWidth / 2 * (last ? 1 : 1.25);
      const src = [add(c, nSrc, -flip * sw), add(c, nSrc, flip * sw)];
      const d = unit(from, p), nd = { x: -d.y, y: d.x };
      const sign = Math.sign(nd.x * (hipC.x - p.x) + nd.y * (hipC.y - p.y)) || 1; // towards the body
      const dw = sw * pxPerSrc * Math.max(.9, Math.min(1.15, k));
      const dst = [add(p, nd, -sign * dw), add(p, nd, sign * dw)];
      strip(tris, prevSrc, prevDst, src, dst);
      prevSrc = src; prevDst = dst; from = p;
    });
  });
  return tris;
}

const lum = (d, i) => .299 * d[i] + .587 * d[i + 1] + .114 * d[i + 2];

// Draws the warped garment into frame. mask: 1 hair, 2 body skin, 3 face skin, 4 clothes.
export function render(frame, garment, tris, { mask, front = [], allow, light } = {}) {
  const { data, width: W, height: H } = frame;
  const label = (x, y) => mask ? mask.data[Math.floor(y * mask.height / H) * mask.width + Math.floor(x * mask.width / W)] : 0;
  let sum = 0, n = 0;
  if (mask) for (let y = 0; y < H; y += 4) for (let x = 0; x < W; x += 4) if (label(x, y) === 4) { sum += lum(light ?? data, (y * W + x) * 4); n++; }
  const mean = n ? sum / n : 0;
  const nearFront = (x, y) => front.some(([a, b, rad]) => {
    const dx = b.x - a.x, dy = b.y - a.y, t = Math.max(0, Math.min(1, ((x - a.x) * dx + (y - a.y) * dy) / (dx * dx + dy * dy || 1)));
    return Math.hypot(x - a.x - dx * t, y - a.y - dy * t) < rad;
  });
  const lit = light ?? data.slice();
  const done = new Uint8Array(W * H);
  let painted = 0;
  for (const { src, dst } of tris) {
    const [a, b, c] = dst;
    const det = (b.y - c.y) * (a.x - c.x) + (c.x - b.x) * (a.y - c.y);
    if (Math.abs(det) < 1e-6) continue;
    const x0 = Math.max(0, Math.floor(Math.min(a.x, b.x, c.x))), x1 = Math.min(W - 1, Math.ceil(Math.max(a.x, b.x, c.x)));
    const y0 = Math.max(0, Math.floor(Math.min(a.y, b.y, c.y))), y1 = Math.min(H - 1, Math.ceil(Math.max(a.y, b.y, c.y)));
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      if (done[y * W + x]) continue;
      const u = ((b.y - c.y) * (x - c.x) + (c.x - b.x) * (y - c.y)) / det;
      const v = ((c.y - a.y) * (x - c.x) + (a.x - c.x) * (y - c.y)) / det;
      const t = 1 - u - v;
      if (u < -.002 || v < -.002 || t < -.002) continue;
      const sx = Math.round(u * src[0].x + v * src[1].x + t * src[2].x), sy = Math.round(u * src[0].y + v * src[1].y + t * src[2].y);
      if (sx < 0 || sy < 0 || sx >= garment.width || sy >= garment.height) continue;
      const j = (sy * garment.width + sx) * 4, op = garment.data[j + 3] / 255;
      if (!op) continue;
      const m = label(x, y);
      if (m === 1 || m === 3 || (m === 2 && nearFront(x, y))) continue; // stays in front
      if (allow && !allow(m, x, y)) continue;
      const i = (y * W + x) * 4;
      const shade = mean && m === 4 ? Math.max(.6, Math.min(1.35, (lum(lit, i) + 60) / (mean + 60))) : 1;
      for (let ch = 0; ch < 3; ch++) data[i + ch] = garment.data[j + ch] * shade * op + data[i + ch] * (1 - op);
      done[y * W + x] = 1; painted++;
    }
  }
  return painted;
}

// Forearms held in front of the body are redrawn over the garment.
export function forearmsInFront(lm, w, h) {
  const P = i => ({ x: lm[i].x * w, y: lm[i].y * h });
  const shW = Math.hypot(P(11).x - P(12).x, P(11).y - P(12).y);
  const z = (lm[11].z + lm[12].z) / 2;
  return [[13, 15], [14, 16]].filter(([, wr]) => (lm[wr].z ?? 0) < z - .1)
    .map(([el, wr]) => [P(el), add(P(wr), unit(P(el), P(wr)), shW * .35), shW * .2]);
}
