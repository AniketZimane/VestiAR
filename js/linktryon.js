// "Try from a shopping link" panel. Self-contained: the rest of the app is unchanged.
import { imageFromFile } from './scan.js';
import { getDetector } from './pose.js';
import { getSegmenter } from './segment.js';
import { cutout, placement } from './cutout.js';
import { analyse, buildMesh, render, forearmsInFront } from './warp.js';
import { analyseWorn, trim, fabricSwatch, steadyPose } from './worn.js';
import { retexture, garmentBand } from './retexture.js';
import { recommend } from './fit.js';

const $ = id => document.getElementById(id);
const say = t => { $('linkStatus').textContent = t; };
const canvas = $('linkCanvas'), ctx = canvas.getContext('2d'), video = $('linkVideo');
let swatch, lastPose, pixels, shape, segment, stillMask, product, cut, person, stream, run = 0, ai = false;

async function api(path, options) {
  const r = await fetch(path, options);
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.error || 'The server did not answer. Restart it with npm start.');
  return d;
}
const guard = fn => async (...a) => { try { await fn(...a); } catch (e) { say(e.message); } };

async function setGarment(img) {
  product = img;
  say('Cutting out the garment…');
  let mask = null;
  try { mask = (await getSegmenter())(img); } catch { /* fall back to background removal */ }
  cut = cutout(img, mask, $('linkType').value);
  pixels = cut.getContext('2d').getImageData(0, 0, cut.width, cut.height);
  shape = null;
  try { // a shop photo with a model: read the garment from the model's pose
    const lm = (await getDetector('VIDEO')).detectForVideo(img, performance.now()).landmarks?.[0];
    const skin = mask && mask.data.filter(v => v === 2 || v === 3).length > mask.data.length * .01;
    if (lm && skin) shape = analyseWorn(pixels, lm, $('linkType').value, cut.crop, img.width, img.height);
  } catch { /* flat product picture */ }
  try { shape ??= analyse(pixels, $('linkType').value); } catch { shape = null; }
  if (shape) { trim(pixels, shape); swatch = fabricSwatch(pixels, shape); }
  const preview = $('linkCut'); preview.width = cut.width; preview.height = cut.height;
  preview.getContext('2d').putImageData(pixels, 0, 0);
  showSizes();
  say('Garment ready. Now add your photo or open the camera.');
  still();
}

// Size advice. Uses the shop's chart if typed, otherwise the sample chart for this kind of garment.
let catalog, chosen;
const typedChart = () => Object.fromEntries([...$('linkChart').value.matchAll(/([A-Za-z0-9]+)\s*[:=]\s*(\d+(?:\.\d+)?)/g)].map(m => [m[1].toUpperCase(), +m[2]]));
function sizeAdvice() {
  if (!catalog) return null;
  const type = $('linkType').value, region = type === 'bottom' ? 'hip' : 'chest';
  const body = Object.fromEntries(['height', 'chest', 'waist', 'hip', 'shoulder', 'arm', 'inseam'].map(k => [k, +$('m_' + k).value]));
  const chart = typedChart(), own = Object.keys(chart).length > 0;
  const base = catalog.find(g => g.id === { top: 'shirt', bottom: 'jeans', dress: 'dress' }[type]);
  const garment = own ? { rules: { [region]: base.rules[region] }, sizes: Object.fromEntries(Object.entries(chart).map(([k, v]) => [k, { [region]: v }])) } : base;
  const res = recommend(garment, body, { stretch: base.stretch });
  if (!res.fits.some(f => f.size === chosen)) chosen = res.best;
  const fit = res.fits.find(f => f.size === chosen), r = fit.regions.find(x => x.region === region);
  return { res, fit, r, own, region, body };
}
function showSizes() {
  const a = sizeAdvice(); if (!a) return;
  $('linkSizes').replaceChildren(...a.res.fits.map(f => {
    const b = document.createElement('button');
    b.textContent = f.size + (f.size === a.res.best ? ' ★' : ''); b.className = f.size === chosen ? 'on' : '';
    b.onclick = () => { chosen = f.size; showSizes(); still(); };
    return b;
  }));
  $('linkAdvice').textContent = `Best size: ${a.res.best}. ${chosen}: ${a.r.status}, ${a.r.ease >= 0 ? '+' : ''}${a.r.ease} cm at the ${a.region}. ` +
    `Based on chest ${a.body.chest}, waist ${a.body.waist}, hip ${a.body.hip} cm in "Measurements" above` +
    (a.own ? ' and the shop chart.' : ' and a SAMPLE chart. Type the shop chart for a real answer.');
}

async function loadLink() {
  const link = $('linkUrl').value.trim();
  if (!link) return say('Paste a product link first.');
  say('Reading the product page…'); $('linkThumbs').replaceChildren();
  const { title, images } = await api('/api/product?url=' + encodeURIComponent(link));
  const thumbs = images.map(src => {
    const b = document.createElement('button'), i = document.createElement('img');
    i.src = '/api/image?url=' + encodeURIComponent(src); i.alt = 'Product picture'; b.append(i);
    b.onclick = guard(async () => {
      const blob = await fetch(i.src).then(r => { if (!r.ok) throw new Error('That picture could not be loaded.'); return r.blob(); });
      await setGarment(await imageFromFile(blob));
    });
    return b;
  });
  $('linkThumbs').append(...thumbs);
  say(`${title || 'Product found'}. Click the picture that shows the garment most clearly.`);
}

function stopCamera() { run++; stream?.getTracks().forEach(t => t.stop()); stream = null; video.srcObject = null; }

// Garment girth compared with yours, for the selected size.
function easeNow() {
  const a = sizeAdvice(), mine = a?.body[a.region];
  return a?.own && mine ? Math.max(.85, Math.min(1.5, a.r.garment / mine)) : +$('linkFit').value;
}

// Most realistic: recolour the clothes you are wearing with the product's fabric,
// then place its collar, buttons and prints on top, only where you wear clothing.
function drawOnClothes(frame, lm, mask, tris, w, h) {
  const light = frame.data.slice(), type = $('linkType').value;
  const shW = Math.hypot((lm[11].x - lm[12].x) * w, (lm[11].y - lm[12].y) * h);
  const cx = (lm[11].x + lm[12].x) / 2 * w, neckY = (lm[11].y + lm[12].y) / 2 * h - shW * .2;
  const mine = { ...mask, data: mask.data.slice() }; // ignore other people's clothes
  for (let y = 0; y < mine.height; y++) for (let x = 0; x < mine.width; x++)
    if (Math.abs(x * w / mine.width - cx) > shW * 1.5) mine.data[y * mine.width + x] = 0;
  const srcWidth = type === 'bottom' ? shape.hip[1] - shape.hip[0] : shape.body[1] - shape.body[0];
  const scale = shW * 1.32 / srcWidth;
  const changed = retexture(frame, mine, swatch, { band: garmentBand(lm, type, h), tilePx: Math.max(4, swatch.width * scale), origin: [cx, neckY] });
  render(frame, pixels, tris, { mask: mine, light, front: forearmsInFront(lm, w, h),
    allow: (m, x, y) => m === 4 || (m === 2 && Math.hypot(x - cx, y - neckY) > shW * .55) });
  return changed;
}

function label(w) {
  const a = sizeAdvice(); if (!a) return;
  const text = `Size ${chosen}${chosen === a.res.best ? ' (best)' : ''} · ${a.r.status}${a.own ? '' : ' · sample chart'}`;
  const mirrored = canvas.style.transform.includes('-1');
  ctx.save();
  if (mirrored) { ctx.translate(w, 0); ctx.scale(-1, 1); } // keep the text readable
  ctx.font = `600 ${Math.max(14, w * .028)}px system-ui`;
  ctx.fillStyle = 'rgba(0,0,0,.7)'; ctx.fillRect(8, 8, ctx.measureText(text).width + 20, Math.max(14, w * .028) * 1.8);
  ctx.fillStyle = '#fff'; ctx.textBaseline = 'top'; ctx.fillText(text, 18, 8 + Math.max(14, w * .028) * .4);
  ctx.restore();
}

function draw(source, raw, mask) {
  const w = source.videoWidth || source.width, h = source.videoHeight || source.height;
  if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
  ctx.drawImage(source, 0, 0, w, h);
  if (!cut || !raw || (raw[11].visibility ?? 1) < .5 || (raw[12].visibility ?? 1) < .5) { lastPose = null; return; }
  const lm = steadyPose(raw, w, h, stream ? lastPose : null); lastPose = lm;
  const mode = $('linkMode').value;
  if (mode !== 'sticker' && shape) {
    const tris = buildMesh(shape, lm, w, h, { ease: easeNow(), widthScale: +$('linkWidth').value, lengthScale: +$('linkLength').value });
    const frame = ctx.getImageData(0, 0, w, h);
    const done = mode === 'worn' && mask && swatch ? drawOnClothes(frame, lm, mask, tris, w, h) : 0;
    if (!done) render(frame, pixels, tris, { mask, front: forearmsInFront(lm, w, h) });
    ctx.putImageData(frame, 0, 0);
  } else {
    const p = placement(lm, $('linkType').value, w, h, cut.height / cut.width, +$('linkWidth').value, +$('linkLength').value);
    ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.angle);
    ctx.drawImage(cut, -p.width / 2, 0, p.width, p.height);
    ctx.restore();
  }
  label(w);
}

let stillPose;
function still() { if (person && !stream) draw(person, stillPose, stillMask); }
async function loadSegmenter() { try { segment ??= await getSegmenter(); } catch { /* works without it, with less realism */ } }

async function usePhoto(file) {
  stopCamera();
  person = await imageFromFile(file);
  say('Finding your body…');
  stillPose = (await getDetector('VIDEO')).detectForVideo(person, performance.now()).landmarks?.[0];
  await loadSegmenter();
  stillMask = segment?.(person);
  canvas.style.transform = '';
  still();
  say(stillPose ? '' : 'No person found in that photo. Use a clear front photo.');
}

async function useCamera() {
  stopCamera(); const id = run;
  say('Starting camera…');
  const det = await getDetector('VIDEO');
  await loadSegmenter();
  const s = await navigator.mediaDevices.getUserMedia({ video: { width: 960, height: 540, facingMode: 'user' } });
  if (id !== run) return s.getTracks().forEach(t => t.stop());
  stream = s; video.srcObject = s; await video.play();
  canvas.style.transform = 'scaleX(-1)';
  say(cut ? '' : 'Choose a garment picture to see it on you.');
  const tick = () => {
    if (id !== run) return;
    draw(video, det.detectForVideo(video, performance.now()).landmarks?.[0], segment?.(video));
    requestAnimationFrame(tick);
  };
  tick();
}

async function realistic() {
  if (!product) return say('Choose a garment picture first.');
  if (!person && !stream) return say('Add your photo or open the camera first.');
  if (!$('linkConsent').checked) return say('Tick the box to confirm before your photo is uploaded.');
  let shot = person;
  if (stream) { // take a clean frame without the overlay
    shot = document.createElement('canvas'); shot.width = video.videoWidth; shot.height = video.videoHeight;
    shot.getContext('2d').drawImage(video, 0, 0); person = shot;
    stopCamera(); canvas.style.transform = '';
  }
  const category = { top: 'tops', bottom: 'bottoms', dress: 'one-pieces' }[$('linkType').value];
  $('linkAI').disabled = true;
  try {
    say('Creating your try-on… this can take up to a minute.');
    const { id } = await api('/api/tryon', { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ person: shot.toDataURL('image/jpeg', .92), garment: product.toDataURL('image/jpeg', .92), category }) });
    for (let i = 0; i < 60; i++) {
      await new Promise(r => setTimeout(r, 2000));
      const s = await api('/api/tryon/' + id);
      if (s.status === 'failed') throw new Error(s.error || 'The try-on failed. Try a clearer photo.');
      if (s.status === 'completed') {
        const out = new Image(); out.src = s.image; await out.decode();
        canvas.width = out.width; canvas.height = out.height; ctx.drawImage(out, 0, 0);
        return say('AI-generated picture. It shows the look, not the exact fit.');
      }
    }
    throw new Error('The try-on took too long. Please try again.');
  } finally { $('linkAI').disabled = false; }
}

$('linkGo').onclick = guard(loadLink);
$('linkFile').onchange = guard(async e => { const f = e.target.files[0]; if (f) await setGarment(await imageFromFile(f)); });
$('linkPhoto').onchange = guard(async e => { const f = e.target.files[0]; if (f) await usePhoto(f); e.target.value = ''; });
$('linkCamera').onclick = guard(useCamera);
$('linkStop').onclick = () => { stopCamera(); say('Camera stopped.'); };
$('linkType').onchange = guard(async () => { if (product) await setGarment(product); });
for (const id of ['linkWidth', 'linkLength', 'linkMode', 'linkFit']) $(id).oninput = still;
$('linkChart').oninput = () => { chosen = null; showSizes(); still(); };
document.getElementById('measures').addEventListener('change', () => { showSizes(); still(); });
fetch('./data/catalog.json').then(r => r.json()).then(d => { catalog = d.garments; showSizes(); });
$('linkAI').onclick = guard(realistic);
// Sends a patch of the product's fabric to the existing 3D avatar through its swatch upload.
$('linkFabric').onclick = () => {
  if (!cut) return say('Choose a garment picture first.');
  if (!swatch) return say('Could not read the fabric from this picture.');
  const t = document.createElement('canvas'); t.width = t.height = swatch.width;
  t.getContext('2d').putImageData(new ImageData(swatch.data, swatch.width, swatch.height), 0, 0);
  const c = document.createElement('canvas'); c.width = c.height = 256;
  c.getContext('2d').drawImage(t, 0, 0, 256, 256);
  c.toBlob(blob => {
    const data = new DataTransfer(); data.items.add(new File([blob], 'fabric.png', { type: 'image/png' }));
    $('swatch').files = data.files; $('swatch').dispatchEvent(new Event('change'));
    say('Fabric applied to the 3D model above.');
  });
};

api('/api/config').then(c => { ai = c.ai; }).catch(() => {}).finally(() => {
  $('linkAI').disabled = !ai;
  $('linkAIHint').textContent = ai ? 'Realistic AI try-on is on.' : 'Realistic AI try-on is off: start the server with FASHN_API_KEY set (see README).';
});
