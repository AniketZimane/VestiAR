// Mirror mode: your real image, with the chosen fabric on your clothes.
import { getSegmenter } from './segment.js';
import { getDetector } from './pose.js';
import { retexture, garmentBand } from './retexture.js';

export function createMirror(canvas, video, onStatus, getLook) {
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  let stream, run = 0, still = null, tile, tileSource;

  function tileData(image) {
    if (image !== tileSource) {
      tile = image.getContext('2d').getImageData(0, 0, image.width, image.height); tileSource = image;
    }
    return tile;
  }

  function draw(source, segment, pose) {
    const w = source.videoWidth || source.width, h = source.videoHeight || source.height;
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    ctx.drawImage(source, 0, 0, w, h);
    const look = getLook();
    const lm = pose.detectForVideo(source, performance.now()).landmarks?.[0];
    const seen = lm && [11, 12].every(i => (lm[i].visibility ?? 1) > .4);
    const frame = ctx.getImageData(0, 0, w, h);
    // scale the fabric to real size using shoulder width
    const shoulderPx = seen ? Math.hypot((lm[11].x - lm[12].x) * w, (lm[11].y - lm[12].y) * h) : w * .25;
    const changed = retexture(frame, segment(source), tileData(look.image), {
      band: garmentBand(seen ? lm : null, look.type, h),
      tilePx: Math.max(8, shoulderPx / look.shoulderCm * 10),
      origin: seen ? [(lm[11].x + lm[12].x) / 2 * w, (lm[11].y + lm[12].y) / 2 * h] : [0, 0],
    });
    ctx.putImageData(frame, 0, 0);
    onStatus(changed ? '' : 'No clothing found for this garment type. Step back so it is in view.');
  }

  async function models() {
    onStatus('Loading models… (first run downloads them)');
    return Promise.all([getSegmenter(), getDetector('VIDEO')]);
  }

  function stop() {
    run++; still = null;
    stream?.getTracks().forEach(t => t.stop()); stream = null; video.srcObject = null;
  }

  return {
    stop,
    async live() {
      stop(); const id = run;
      const [segment, pose] = await models();
      const s = await navigator.mediaDevices.getUserMedia({ video: { width: 960, height: 540, facingMode: 'user' } });
      if (id !== run) return s.getTracks().forEach(t => t.stop());
      stream = s; video.srcObject = s; await video.play();
      canvas.style.transform = 'scaleX(-1)';
      const tick = () => {
        if (id !== run) return;
        draw(video, segment, pose);
        requestAnimationFrame(tick);
      };
      tick();
    },
    async photo(image) {
      stop(); const id = run;
      const [segment, pose] = await models();
      if (id !== run) return;
      still = () => draw(image, segment, pose);
      canvas.style.transform = '';
      still();
    },
    refresh() { still?.(); },
  };
}
