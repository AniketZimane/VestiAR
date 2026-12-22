// Turns pose landmarks + a person segmentation mask into body measurements (cm).
// Pure functions: no DOM, so they can be unit-tested in Node.
export const LM = { nose:0, lSh:11, rSh:12, lEl:13, rEl:14, lWr:15, rWr:16, lHip:23, rHip:24, lKnee:25, rKnee:26, lAnk:27, rAnk:28 };

// Front-view levels as a fraction of the shoulder->hip distance.
const LEVELS = { chest: 0.30, waist: 0.70, hip: 1.05 };
// Depth / width ratios used when there is no side view.
export const DEFAULT_DEPTH = { chest: 0.72, waist: 0.74, hip: 0.72 };

export function ellipsePerimeter(a, b) { // Ramanujan
  return Math.PI * (3 * (a + b) - Math.sqrt((3 * a + b) * (a + 3 * b)));
}

export function maskExtent(mask) {
  const { data, width, height } = mask;
  let top = -1, bottom = -1;
  for (let y = 0; y < height; y++) {
    let n = 0;
    for (let x = 0; x < width; x++) if (data[y * width + x] > 0.5) n++;
    if (n > 1) { if (top < 0) top = y; bottom = y; }
  }
  return { top, bottom };
}

// Width of the connected run of body pixels in row y that contains column cx.
export function runWidth(mask, y, cx) {
  const { data, width, height } = mask;
  y = Math.max(0, Math.min(height - 1, Math.round(y)));
  cx = Math.max(0, Math.min(width - 1, Math.round(cx)));
  const on = x => data[y * width + x] > 0.5;
  if (!on(cx)) return 0;
  let l = cx, r = cx;
  while (l > 0 && on(l - 1)) l--;
  while (r < width - 1 && on(r + 1)) r++;
  return r - l + 1;
}

function frameGeometry(lm, mask) {
  const px = i => ({ x: lm[i].x * mask.width, y: lm[i].y * mask.height });
  const mid = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
  const sh = mid(px(LM.lSh), px(LM.rSh)), hip = mid(px(LM.lHip), px(LM.rHip));
  return { px, sh, hip, torso: hip.y - sh.y };
}

// 'front' | 'side' | null, judged from shoulder spread relative to torso length.
export function classifyView(lm, aspect = 1) {
  const dx = Math.abs(lm[LM.lSh].x - lm[LM.rSh].x) * aspect;
  const torso = Math.abs((lm[LM.lHip].y + lm[LM.rHip].y) / 2 - (lm[LM.lSh].y + lm[LM.rSh].y) / 2);
  if (!torso) return null;
  const r = dx / torso;
  return r > 0.5 ? 'front' : r < 0.22 ? 'side' : null;
}

export function checkFrame(lm) {
  const need = [LM.lSh, LM.rSh, LM.lHip, LM.rHip, LM.lAnk, LM.rAnk, LM.nose];
  const out = need.some(i => lm[i].y < 0 || lm[i].y > 1 || lm[i].x < 0 || lm[i].x > 1 || (i !== LM.nose && (lm[i].visibility ?? 1) < 0.3));
  return out ? 'Full body (head to feet) must be visible.' : null;
}

function sliceWidths(lm, mask, heightCm) {
  const g = frameGeometry(lm, mask);
  const ext = maskExtent(mask);
  const pxH = ext.bottom - ext.top + 1;
  if (ext.top < 0 || pxH < 50 || g.torso <= 0) throw new Error('Could not find a full standing body in the image.');
  const cmPerPx = heightCm / pxH;
  const w = {};
  for (const [k, f] of Object.entries(LEVELS)) {
    const y = g.sh.y + g.torso * f;
    const cx = g.sh.x + (g.hip.x - g.sh.x) * f;
    // median of 5 neighbouring rows to reduce mask noise
    const rows = [-4, -2, 0, 2, 4].map(d => runWidth(mask, y + d, cx)).sort((a, b) => a - b);
    w[k] = rows[2] * cmPerPx;
  }
  return { g, ext, cmPerPx, w };
}

export function measureFront(lm, mask, heightCm) {
  const { g, ext, cmPerPx, w } = sliceWidths(lm, mask, heightCm);
  const dist = (a, b) => Math.hypot(g.px(a).x - g.px(b).x, g.px(a).y - g.px(b).y) * cmPerPx;
  const shoulder = dist(LM.lSh, LM.rSh) * 1.12; // joint centres -> outer shoulder
  // If arms touch the torso the run includes them; clamp to a plausible width.
  const merged = w.chest > shoulder * 1.02;
  if (merged) w.chest = shoulder * 0.86;
  if (w.waist > shoulder * 1.1) w.waist = w.chest * 0.88;
  const arm = (dist(LM.lSh, LM.lEl) + dist(LM.lEl, LM.lWr) + dist(LM.rSh, LM.rEl) + dist(LM.rEl, LM.rWr)) / 2;
  const inseam = (ext.bottom - (g.hip.y + g.torso * 0.18)) * cmPerPx;
  return { widths: w, shoulder, arm, inseam, warnings: merged ? ['Arms were touching the body; chest width was estimated. Hold arms slightly out.'] : [] };
}

export function measureSide(lm, mask, heightCm) {
  return { depths: sliceWidths(lm, mask, heightCm).w };
}

export function median(a) {
  const s = [...a].sort((x, y) => x - y), m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

// fronts: measureFront results; sides: measureSide results.
export function combine(fronts, sides, heightCm) {
  if (!fronts.length) throw new Error('No usable front view. Stand facing the camera, full body visible.');
  const med = f => median(fronts.map(f));
  const out = { height: heightCm };
  const warnings = [...new Set(fronts.flatMap(f => f.warnings))];
  for (const k of ['chest', 'waist', 'hip']) {
    const width = med(f => f.widths[k]);
    let depth = sides.length ? median(sides.map(s => s.depths[k])) : width * DEFAULT_DEPTH[k];
    depth = Math.max(width * 0.55, Math.min(width * 1.05, depth));
    out[k] = ellipsePerimeter(width / 2, depth / 2);
  }
  if (!sides.length) warnings.push('No side view: body depth is assumed, so circumferences are less reliable.');
  out.shoulder = med(f => f.shoulder);
  out.arm = med(f => f.arm);
  out.inseam = med(f => f.inseam);
  for (const k in out) out[k] = Math.round(out[k] * 10) / 10;
  return { body: out, warnings };
}
