// Handles real shop photos (a model wearing the item) and half-body webcam views.
const lum = (d, i) => [d[i], d[i + 1], d[i + 2]];

// First row below mid-torso where the colour stops matching the chest (belt / trousers).
export function waistline(g, cx, halfWidth, shoulderY, hipY) {
  const { data, width: W, height: H } = g, torso = hipY - shoulderY;
  const rowColour = y => {
    const px = [];
    for (let x = Math.max(0, Math.round(cx - halfWidth)); x <= Math.min(W - 1, Math.round(cx + halfWidth)); x++) {
      const i = (y * W + x) * 4; if (data[i + 3] > 127) px.push(lum(data, i));
    }
    return px.length ? [0, 1, 2].map(c => px.map(p => p[c]).sort((a, b) => a - b)[px.length >> 1]) : null;
  };
  const chest = rowColour(Math.max(0, Math.min(H - 1, Math.round(shoulderY + torso * .35))));
  let streak = 0;
  for (let y = Math.round(shoulderY + torso * .6); chest && y < Math.min(H, hipY + torso * .25); y++) {
    const c = rowColour(y);
    streak = c && Math.hypot(c[0] - chest[0], c[1] - chest[1], c[2] - chest[2]) > 60 ? streak + 1 : 0;
    if (streak >= Math.max(3, torso * .03)) return y - streak + 1;
  }
  return null;
}

// Garment description (same shape as analyse()) taken from the pose of the person in the shop photo.
// crop: {x, y} offset of the cut-out inside the shop photo of size w x h.
export function analyseWorn(g, lm, type, crop, w, h) {
  const P = i => ({ x: lm[i].x * w - crop.x, y: lm[i].y * h - crop.y });
  const sh = [P(12), P(11)], hips = [P(24), P(23)];
  const shW = Math.abs(sh[1].x - sh[0].x), cx = (sh[0].x + sh[1].x) / 2;
  const shY = (sh[0].y + sh[1].y) / 2, hipY = (hips[0].y + hips[1].y) / 2, torso = hipY - shY;
  if (!(shW > 10 && torso > 10)) return null;
  const l = cx - shW * .66, r = cx + shW * .66, top = Math.max(0, shY - torso * .12);
  if (type === 'bottom') {
    const half = Math.max(Math.abs(hips[1].x - hips[0].x) * .95, shW * .5), hc = (hips[0].x + hips[1].x) / 2;
    const waistY = Math.max(0, hipY - torso * .2), ankleY = Math.min(g.height - 1, (P(27).y + P(28).y) / 2);
    const ankles = [P(28), P(27)];
    return { type, waist: [hc - half * .85, hc + half * .85], hip: [hc - half, hc + half], hipY, crotchY: hipY + torso * .2,
      legs: ankles.map(a => [a.x - half * .36, a.x + half * .36]), hemY: ankleY, skirt: false, cut: [waistY, g.height] };
  }
  let hemY = type === 'dress' ? g.height - 1
    : waistline(g, cx, shW * .3, shY, hipY) ?? Math.min(g.height - 1, hipY + torso * .08);
  hemY = Math.round(Math.min(g.height - 1, hemY));
  const opaque = p => p.x >= 0 && p.y >= 0 && p.x < g.width && p.y < g.height && g.data[(Math.round(p.y) * g.width + Math.round(p.x)) * 4 + 3] > 127;
  const sleeves = [[12, 14, 16], [11, 13, 15]].map(([s, e, wr], i) => {
    const path = [P(s), P(e), P(wr)];
    let cuff = path[0], length = 0, run = 0;
    for (let seg = 0; seg < 2; seg++) for (let t = .1; t <= 1.001; t += .1) {
      const a = path[seg], b = path[seg + 1], p = { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
      run += Math.hypot(b.x - a.x, b.y - a.y) * .1;
      if (opaque(p)) { cuff = p; length = run; }
    }
    return length > shW * .2 ? { cuff, length, cuffWidth: shW * (length > shW ? .2 : .3) } : null;
  });
  return { type, body: [l, r], shoulders: [{ x: l + shW * .05, y: top }, { x: r - shW * .05, y: top }],
    armpits: [{ x: l, y: shY + torso * .3 }, { x: r, y: shY + torso * .3 }],
    hemY, hem: [l, r], sleeves, cut: [0, hemY + 1] };
}

// Erases the parts of the cut-out that are not this garment (e.g. trousers under a shirt).
export function trim(g, info) {
  if (!info.cut) return g;
  for (let y = 0; y < g.height; y++) if (y < info.cut[0] || y >= info.cut[1])
    for (let x = 0; x < g.width; x++) g.data[(y * g.width + x) * 4 + 3] = 0;
  return g;
}

// Seamless (mirrored) fabric tile cut from the chest (or thigh), so colour and pattern carry over.
export function fabricSwatch(g, info) {
  const bottom = info.type === 'bottom';
  const [l, r] = bottom ? info.legs[0] : info.body;
  const y = bottom ? (info.crotchY + info.hemY) / 2 : info.shoulders[0].y + (info.hemY - info.shoulders[0].y) * .5;
  const side = Math.max(4, Math.round((r - l) * (bottom ? .5 : .22)));
  const x0 = Math.round(bottom ? (l + r) / 2 - side / 2 : l + (r - l) * .18), y0 = Math.round(y - side / 2);
  const at = (x, yy) => (Math.max(0, Math.min(g.height - 1, yy)) * g.width + Math.max(0, Math.min(g.width - 1, x))) * 4;
  const mean = [0, 0, 0]; let n = 0;
  for (let j = 0; j < side; j++) for (let i = 0; i < side; i++) {
    const p = at(x0 + i, y0 + j);
    if (g.data[p + 3] > 127) { for (let c = 0; c < 3; c++) mean[c] += g.data[p + c]; n++; }
  }
  const size = side * 2, data = new Uint8ClampedArray(size * size * 4);
  for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) {
    const p = at(x0 + (i < side ? i : size - 1 - i), y0 + (j < side ? j : size - 1 - j)), q = (j * size + i) * 4;
    for (let c = 0; c < 3; c++) data[q + c] = g.data[p + 3] > 127 ? g.data[p + c] : mean[c] / (n || 1);
    data[q + 3] = 255;
  }
  return { data, width: size, height: size };
}

// A webcam often shows only head and chest. Estimate what is out of view, and reduce jitter.
export function steadyPose(lm, w, h, previous) {
  const out = lm.map(p => ({ ...p }));
  const seen = i => (lm[i].visibility ?? 1) > .6 && lm[i].y < 1.02;
  const sW = Math.hypot((lm[11].x - lm[12].x) * w, (lm[11].y - lm[12].y) * h);
  const put = (i, from, dx, dy) => { out[i] = { x: out[from].x + dx * sW / w, y: out[from].y + dy * sW / h, z: 0, visibility: 1 }; };
  if (!(seen(23) && seen(24))) { put(23, 11, -.1, 1.35); put(24, 12, .1, 1.35); put(25, 23, 0, 1.1); put(26, 24, 0, 1.1); put(27, 25, 0, 1.1); put(28, 26, 0, 1.1); }
  if (!seen(13)) put(13, 11, .2, .85);
  if (!seen(14)) put(14, 12, -.2, .85);
  if (!seen(15)) put(15, 13, .08, .75);
  if (!seen(16)) put(16, 14, -.08, .75);
  if (previous) out.forEach((p, i) => { p.x = previous[i].x * .5 + p.x * .5; p.y = previous[i].y * .5 + p.y * .5; });
  return out;
}
