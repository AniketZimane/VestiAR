// Puts a new fabric on the clothes already worn, keeping their real folds and shadows.
export const CLOTHES = 4;

// Vertical band (pixel rows) covered by each garment type, from pose landmarks.
export function garmentBand(lm, type, h) {
  if (!lm) return [0, h];
  const sh = (lm[11].y + lm[12].y) / 2 * h, hip = (lm[23].y + lm[24].y) / 2 * h, t = hip - sh;
  if (type === 'bottom') return [hip - t * .12, h];
  if (type === 'dress') return [sh - t * .35, (lm[25].y + lm[26].y) / 2 * h];
  return [sh - t * .35, hip + t * .12];
}

// frame, tile: {data: RGBA, width, height}. Changes frame in place; returns pixels changed.
export function retexture(frame, mask, tile, { band = [0, frame.height], tilePx = tile.width, origin = [0, 0] } = {}) {
  const { data, width: w, height: h } = frame;
  const y0 = Math.max(0, Math.floor(band[0])), y1 = Math.min(h, Math.ceil(band[1]));
  const picked = [];
  let sum = 0;
  for (let y = y0; y < y1; y++) {
    const my = Math.floor(y * mask.height / h) * mask.width;
    for (let x = 0; x < w; x++) {
      if (mask.data[my + Math.floor(x * mask.width / w)] !== CLOTHES) continue;
      const i = (y * w + x) * 4;
      const l = .299 * data[i] + .587 * data[i + 1] + .114 * data[i + 2];
      picked.push(i, l, x, y); sum += l;
    }
  }
  const n = picked.length / 4;
  if (!n) return 0;
  const mean = sum / n;
  const wrap = (v, size) => Math.floor(((v / tilePx) % 1 + 1) % 1 * size);
  for (let k = 0; k < picked.length; k += 4) {
    const [i, l, x, y] = [picked[k], picked[k + 1], picked[k + 2], picked[k + 3]];
    const j = (wrap(y - origin[1], tile.height) * tile.width + wrap(x - origin[0], tile.width)) * 4;
    // brightness relative to the original garment = its folds and lighting
    const shade = Math.max(.45, Math.min(1.5, (l + 40) / (mean + 40)));
    data[i] = tile.data[j] * shade; data[i + 1] = tile.data[j + 1] * shade; data[i + 2] = tile.data[j + 2] * shade;
  }
  return n;
}
