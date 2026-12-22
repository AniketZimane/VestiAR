// Photo / video / webcam capture -> measurements.
import { detectImage } from './pose.js';
import { measureFront, measureSide, combine, classifyView, checkFrame } from './measure.js';

function toCanvas(src, w, h) {
  const k = Math.min(1, 960 / Math.max(w, h));
  const c = document.createElement('canvas');
  c.width = Math.round(w * k); c.height = Math.round(h * k);
  c.getContext('2d').drawImage(src, 0, 0, c.width, c.height);
  return c;
}

export async function imageFromFile(file) {
  const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' });
  return toCanvas(bmp, bmp.width, bmp.height);
}

// expected: 'front' | 'side' | null (auto, used for video frames)
async function analyse(canvas, heightCm, expected, bag) {
  const r = await detectImage(canvas);
  if (!r) return 'No person detected.';
  const problem = checkFrame(r.landmarks);
  if (problem) return problem;
  const view = expected ?? classifyView(r.landmarks, canvas.width / canvas.height);
  if (view === 'front') bag.fronts.push(measureFront(r.landmarks, r.mask, heightCm));
  if (view === 'side') bag.sides.push(measureSide(r.landmarks, r.mask, heightCm));
  return null;
}

export async function scanPhotos(frontFile, sideFile, heightCm, backFile) {
  const bag = { fronts: [], sides: [] };
  const err = await analyse(await imageFromFile(frontFile), heightCm, 'front', bag);
  if (err) throw new Error('Front photo: ' + err);
  if (backFile) { // a back view shows the same widths as the front
    const e = await analyse(await imageFromFile(backFile), heightCm, 'front', bag);
    if (e) throw new Error('Back photo: ' + e);
  }
  if (sideFile) {
    const e = await analyse(await imageFromFile(sideFile), heightCm, 'side', bag);
    if (e) throw new Error('Side photo: ' + e);
  }
  return combine(bag.fronts, bag.sides, heightCm);
}

const once = (el, ev) => new Promise((ok, fail) => {
  el.addEventListener(ev, ok, { once: true });
  el.addEventListener('error', () => fail(new Error('This video format cannot be read by the browser.')), { once: true });
});

// A slow full turn in front of a fixed camera gives both front and side frames.
export async function scanVideo(blob, heightCm, onProgress = () => {}, samples = 24) {
  const v = document.createElement('video');
  v.muted = true; v.playsInline = true; v.preload = 'auto';
  const url = URL.createObjectURL(blob);
  try {
    const loaded = once(v, 'loadeddata'); v.src = url; await loaded;
    if (!Number.isFinite(v.duration)) { // MediaRecorder webm has no duration header
      const fixed = once(v, 'seeked'); v.currentTime = 1e9; await fixed;
    }
    const duration = v.duration;
    const bag = { fronts: [], sides: [] };
    for (let i = 0; i < samples; i++) {
      const seek = once(v, 'seeked'); v.currentTime = duration * (i + 0.5) / samples; await seek;
      await analyse(toCanvas(v, v.videoWidth, v.videoHeight), heightCm, null, bag);
      onProgress((i + 1) / samples);
    }
    return combine(bag.fronts, bag.sides, heightCm);
  } finally { URL.revokeObjectURL(url); }
}

export function recordStream(stream, seconds) {
  return new Promise((ok, fail) => {
    const rec = new MediaRecorder(stream), parts = [];
    rec.ondataavailable = e => parts.push(e.data);
    rec.onstop = () => ok(new Blob(parts, { type: rec.mimeType }));
    rec.onerror = e => fail(e.error);
    rec.start();
    setTimeout(() => rec.stop(), seconds * 1000);
  });
}
