import * as THREE from 'three';
import { scanPhotos, scanVideo, recordStream, imageFromFile } from './scan.js';
import { buildBody } from './body.js';
import { buildGarment, FIT_COLORS } from './garment.js';
import { FABRICS, PATTERNS, fabricMaterial } from './fabric.js';
import { recommend } from './fit.js';
import { createViewer } from './viewer.js';
import { createAR } from './ar.js';
import { createMirror } from './mirror.js';

const $ = id => document.getElementById(id);
const FIELDS = { height: 'Height', chest: 'Chest / bust', waist: 'Waist', hip: 'Hips', shoulder: 'Shoulder width', arm: 'Arm length', inseam: 'Inseam' };
const LIMITS = { height: [120, 220], chest: [60, 170], waist: [45, 170], hip: [60, 180], shoulder: [28, 65], arm: [35, 80], inseam: [45, 110] };
const SAMPLE = { height: 170, chest: 94, waist: 80, hip: 98, shoulder: 42, arm: 58, inseam: 78 };

const { garments } = await fetch('./data/catalog.json').then(r => r.json());
const state = { body: { ...SAMPLE }, garment: garments[0], size: null, fabric: 'cotton', pattern: 'solid', color: '#2b4c7e', image: null, pref: 'regular', heatmap: false };
const viewer = createViewer($('viewer'));
const ar = createAR($('arVideo'), $('arCanvas'), t => { $('arStatus').textContent = t; });
let material, arOn = false, result;
const mirror = createMirror($('mirrorCanvas'), $('mirrorVideo'), t => { $('mirrorStatus').textContent = t; },
  () => ({ image: material.map.image, type: state.garment.type, shoulderCm: state.body.shoulder }));

function options(select, entries) {
  select.replaceChildren(...entries.map(([v, label]) => new Option(label, v)));
}
options($('garment'), garments.map(g => [g.id, g.name]));
options($('fabric'), Object.entries(FABRICS).map(([k, f]) => [k, f.label]));
options($('pattern'), PATTERNS.map(p => [p, p]));
for (const [key, label] of Object.entries(FIELDS)) {
  const l = document.createElement('label');
  l.innerHTML = `${label} (cm)<input type="number" id="m_${key}" step="0.5" min="${LIMITS[key][0]}" max="${LIMITS[key][1]}">`;
  $('measures').append(l);
  l.querySelector('input').addEventListener('change', e => {
    const v = +e.target.value, [lo, hi] = LIMITS[key];
    if (v >= lo && v <= hi) state.body[key] = v;
    e.target.value = state.body[key];
    state.size = null; render();
  });
}
const fillMeasures = () => { for (const k in FIELDS) $('m_' + k).value = state.body[k]; };

function newMaterial() {
  material?.map.dispose(); material?.dispose();
  material = fabricMaterial(state.fabric, state.pattern, state.color, state.image);
}

function render() {
  const g = state.garment;
  const stretch = Math.max(0, g.stretch + FABRICS[state.fabric].extraStretch);
  result = recommend(g, state.body, { stretch, pref: state.pref });
  state.size ??= result.best;
  const fit = result.fits.find(f => f.size === state.size);
  $('sizes').replaceChildren(...result.fits.map(f => {
    const b = document.createElement('button');
    b.textContent = f.size + (f.size === result.best ? ' ★' : '');
    b.className = f.size === state.size ? 'on' : '';
    b.onclick = () => { state.size = f.size; render(); };
    return b;
  }));
  $('advice').textContent = `Recommended: ${result.best}. ${result.note}`;
  $('fitRows').innerHTML = fit.regions.map(r =>
    `<tr><td>${r.region}</td><td>${r.body}</td><td>${r.garment}</td><td>${r.ease > 0 ? '+' : ''}${r.ease}</td>
     <td><span class="tag" style="background:${FIT_COLORS[r.status]}">${r.status}</span></td></tr>`).join('');
  const group = new THREE.Group();
  const make = () => buildGarment(g, state.size, state.body, material, fit, state.heatmap);
  group.add(buildBody(state.body), make().root);
  viewer.show(group);
  if (arOn) ar.setGarment(make(), state.body);
  mirror.refresh();
}

const bind = (id, ev, fn) => $(id).addEventListener(ev, fn);
bind('garment', 'change', e => { state.garment = garments.find(g => g.id === e.target.value); state.size = null; render(); });
for (const k of ['fabric', 'pattern']) bind(k, 'change', e => { state[k] = e.target.value; state.image = null; $('swatch').value = ''; newMaterial(); render(); });
bind('color', 'input', e => { state.color = e.target.value; state.image = null; $('swatch').value = ''; newMaterial(); render(); });
bind('swatch', 'change', async e => { const f = e.target.files[0]; if (!f) return; state.image = await imageFromFile(f); newMaterial(); render(); });
bind('pref', 'change', e => { state.pref = e.target.value; state.size = null; render(); });
bind('heat', 'change', e => { state.heatmap = e.target.checked; render(); });
document.querySelectorAll('[data-view]').forEach(b => b.onclick = () => viewer.view(+b.dataset.view));

function scanHeight() {
  const h = +$('height').value;
  if (!(h >= 120 && h <= 220)) throw new Error('Enter your height (120–220 cm) first.');
  return h;
}
async function runScan(job) {
  const status = $('scanStatus');
  document.querySelectorAll('.scanBtn').forEach(b => b.disabled = true);
  try {
    status.textContent = 'Analysing… (first run downloads the pose model)';
    const { body, warnings } = await job(scanHeight(), p => { status.textContent = `Analysing video ${Math.round(p * 100)}%`; });
    for (const [k, [lo, hi]] of Object.entries(LIMITS)) if (!(body[k] >= lo && body[k] <= hi)) {
      warnings.push(`${FIELDS[k]} read as ${body[k]} cm, which is implausible. A sample value is shown; please enter yours.`);
      body[k] = SAMPLE[k];
    }
    state.body = body; state.size = null; fillMeasures(); render();
    status.textContent = ['Done. Check the measurements below and correct any that look wrong.', ...warnings].join(' ');
  } catch (e) { status.textContent = e.message; }
  finally { document.querySelectorAll('.scanBtn').forEach(b => b.disabled = false); }
}
bind('scanPhotos', 'click', () => runScan(h => {
  const front = $('front').files[0];
  if (!front) throw new Error('Choose a front photo.');
  return scanPhotos(front, $('side').files[0], h, $('back').files[0]);
}));
bind('videoFile', 'change', e => { const f = e.target.files[0]; if (f) runScan((h, p) => scanVideo(f, h, p)); e.target.value = ''; });
bind('record', 'click', () => runScan(async (h, progress) => {
  if (arOn) throw new Error('Stop live AR before recording.');
  const stream = await navigator.mediaDevices.getUserMedia({ video: { width: 720, height: 1280 } });
  const v = $('preview');
  try {
    v.srcObject = stream; v.hidden = false; await v.play();
    for (let i = 5; i > 0; i--) { $('scanStatus').textContent = `Step back, full body in frame. Recording in ${i}…`; await new Promise(r => setTimeout(r, 1000)); }
    $('scanStatus').textContent = 'Recording 12 s: turn slowly all the way round, arms slightly out.';
    const blob = await recordStream(stream, 12);
    return await scanVideo(blob, h, progress);
  } finally { stream.getTracks().forEach(t => t.stop()); v.hidden = true; }
}));

function stopAR() { arOn = false; ar.stop(); $('arStage').hidden = true; $('viewer').hidden = false; $('arBtn').textContent = 'Start live AR'; }
bind('arBtn', 'click', async () => {
  if (arOn) return stopAR();
  $('viewer').hidden = true; $('arStage').hidden = false; $('arBtn').disabled = true;
  try {
    await ar.open(() => { arOn = true; render(); });
    $('arBtn').textContent = 'Back to 3D';
  } catch (e) { stopAR(); $('scanStatus').textContent = 'AR could not start: ' + e.message; }
  finally { $('arBtn').disabled = false; }
});

function closeMirror() {
  mirror.stop(); $('mirrorStage').hidden = true; $('mirrorClose').hidden = true; $('viewer').hidden = false;
}
async function openMirror(start) {
  if (arOn) stopAR();
  $('viewer').hidden = true; $('mirrorStage').hidden = false; $('mirrorClose').hidden = false;
  try { await start(); } catch (e) { $('mirrorStatus').textContent = 'Mirror could not start: ' + e.message; }
}
bind('mirrorBtn', 'click', () => openMirror(() => mirror.live()));
bind('mirrorClose', 'click', closeMirror);
bind('mirrorPhoto', 'change', e => {
  const f = e.target.files[0]; e.target.value = '';
  if (f) openMirror(async () => mirror.photo(await imageFromFile(f)));
});
bind('arBtn', 'click', closeMirror);

fillMeasures(); newMaterial(); render();
window.appReady = true;
