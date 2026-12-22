// Separates a garment from its product picture and works out where to draw it on a body.

// Removes the plain background connected to the picture's edges (flat product shots).
export function removeBackground(data, w, h, tolerance = 32) {
  const corners = [0, w - 1, (h - 1) * w, h * w - 1];
  const bg = [0, 1, 2].map(c => corners.reduce((s, p) => s + data[p * 4 + c], 0) / 4);
  const seen = new Uint8Array(w * h), stack = [];
  const visit = p => {
    if (seen[p]) return; seen[p] = 1;
    const i = p * 4;
    if (Math.hypot(data[i] - bg[0], data[i + 1] - bg[1], data[i + 2] - bg[2]) < tolerance) { data[i + 3] = 0; stack.push(p); }
  };
  for (let x = 0; x < w; x++) { visit(x); visit((h - 1) * w + x); }
  for (let y = 0; y < h; y++) { visit(y * w); visit(y * w + w - 1); }
  while (stack.length) {
    const p = stack.pop(), x = p % w;
    if (x > 0) visit(p - 1);
    if (x < w - 1) visit(p + 1);
    if (p >= w) visit(p - w);
    if (p < w * (h - 1)) visit(p + w);
  }
}

// mask: clothing labels (4 = clothes), used when the picture shows a model wearing the item.
export function cutout(img, mask, type) {
  const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(img, 0, 0);
  const image = ctx.getImageData(0, 0, c.width, c.height), { data, width: w, height: h } = image;
  const at = (x, y) => mask.data[Math.floor(y * mask.height / h) * mask.width + Math.floor(x * mask.width / w)];
  // A visible person (skin) means a model is wearing it; otherwise it is a flat product shot.
  let skin = 0, cloth = 0;
  if (mask) for (const v of mask.data) { if (v === 2 || v === 3) skin++; if (v === 4) cloth++; }
  if (mask && skin > mask.data.length * .01 && cloth > mask.data.length * .03) {
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (at(x, y) !== 4) data[(y * w + x) * 4 + 3] = 0;
  } else removeBackground(data, w, h);
  let x0 = w, x1 = -1, y0 = h, y1 = -1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (data[(y * w + x) * 4 + 3]) {
    x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
  }
  if (x1 < 0) throw new Error('Could not separate the garment. Try a picture with a plain background.');
  ctx.putImageData(image, 0, 0);
  const out = document.createElement('canvas'); out.width = x1 - x0 + 1; out.height = y1 - y0 + 1;
  out.getContext('2d').drawImage(c, x0, y0, out.width, out.height, 0, 0, out.width, out.height);
  out.crop = { x: x0, y: y0 };
  return out;
}

// Returns the top-centre point, size and tilt for the garment, in canvas pixels.
export function placement(lm, type, w, h, aspect, widthScale = 1, lengthScale = 1) {
  const pt = i => ({ x: lm[i].x * w, y: lm[i].y * h });
  const mid = (a, b) => ({ x: (pt(a).x + pt(b).x) / 2, y: (pt(a).y + pt(b).y) / 2 });
  const dist = (a, b) => Math.hypot(pt(a).x - pt(b).x, pt(a).y - pt(b).y);
  const sh = mid(11, 12), hip = mid(23, 24), torso = Math.hypot(hip.x - sh.x, hip.y - sh.y);
  const angle = Math.atan2(pt(11).y - pt(12).y, pt(11).x - pt(12).x);
  const base = type === 'bottom' ? dist(23, 24) * 2.3 : dist(11, 12) * 1.55;
  const width = base * widthScale;
  const anchor = type === 'bottom' ? hip : sh, lift = torso * (type === 'bottom' ? .2 : .2);
  return { x: anchor.x + Math.sin(angle) * lift, y: anchor.y - Math.cos(angle) * lift, width, height: width * aspect * lengthScale, angle };
}
