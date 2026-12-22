import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { measureFront, measureSide, combine, classifyView, ellipsePerimeter, LM } from '../js/measure.js';
import { recommend } from '../js/fit.js';

const { garments } = JSON.parse(readFileSync(new URL('../data/catalog.json', import.meta.url)));
const get = id => garments.find(g => g.id === id);

// Synthetic person: 340 px tall = 170 cm, so 1 px = 0.5 cm.
function person(halfWidthPx) {
  const width = 200, height = 400, data = new Float32Array(width * height);
  for (let y = 30; y < 370; y++) for (let x = 100 - halfWidthPx; x < 100 + halfWidthPx; x++) data[y * width + x] = 1;
  const lm = Array.from({ length: 33 }, () => ({ x: .5, y: .5, z: 0, visibility: 1 }));
  const set = (i, x, y) => { lm[i] = { x: x / width, y: y / height, z: 0, visibility: 1 }; };
  set(LM.lSh, 138, 100); set(LM.rSh, 62, 100); set(LM.lHip, 118, 200); set(LM.rHip, 82, 200);
  set(LM.lEl, 150, 160); set(LM.rEl, 50, 160); set(LM.lWr, 158, 215); set(LM.rWr, 42, 215);
  return { lm, mask: { data, width, height } };
}

test('measures a synthetic silhouette', () => {
  const f = person(32), s = person(22);
  const { body } = combine([measureFront(f.lm, f.mask, 170)], [measureSide(s.lm, s.mask, 170)], 170);
  assert.ok(Math.abs(body.chest - ellipsePerimeter(16, 11)) < .2, String(body.chest));
  assert.equal(classifyView(f.lm, .5), 'front');
});

test('warns without a side view and rejects missing front', () => {
  const f = person(32);
  assert.ok(combine([measureFront(f.lm, f.mask, 170)], [], 170).warnings.some(w => w.includes('side')));
  assert.throws(() => combine([], [], 170));
});

const body = { height: 170, chest: 94, waist: 80, hip: 98, shoulder: 42, arm: 58, inseam: 78 };

test('recommendation grows with the body', () => {
  const order = ['XS', 'S', 'M', 'L', 'XL', 'XXL'];
  for (const g of garments) {
    const small = recommend(g, { ...body, chest: 86, waist: 70, hip: 90 }, { stretch: g.stretch }).best;
    const big = recommend(g, { ...body, chest: 108, waist: 94, hip: 112, shoulder: 46 }, { stretch: g.stretch }).best;
    assert.ok(order.indexOf(big) > order.indexOf(small), `${g.id}: ${small} -> ${big}`);
  }
});

test('says so when nothing fits', () => {
  const r = recommend(get('jeans'), { ...body, waist: 140, hip: 150 }, { stretch: .03 });
  assert.match(r.note, /No size/);
});

test('slim preference never picks a bigger size than relaxed', () => {
  const g = get('tshirt'), sizes = Object.keys(g.sizes);
  const pick = pref => sizes.indexOf(recommend(g, body, { pref }).best);
  assert.ok(pick('slim') <= pick('relaxed'));
});

test('retexture changes only clothing pixels and keeps shading', async () => {
  const { retexture } = await import('../js/retexture.js');
  const frame = { width: 3, height: 1, data: new Uint8ClampedArray([200,200,200,255, 100,100,100,255, 90,60,50,255]) };
  const mask = { width: 3, height: 1, data: new Uint8Array([4, 4, 2]) };
  const tile = { width: 1, height: 1, data: new Uint8ClampedArray([0, 0, 200, 255]) };
  assert.equal(retexture(frame, mask, tile), 2);
  assert.ok(frame.data[2] > frame.data[6], 'lit fold stays brighter');
  assert.deepEqual([...frame.data.slice(8, 11)], [90, 60, 50]);
});

test('reads product pictures from a shop page', async () => {
  const { parseProduct } = await import('../lib/product.js');
  const p = parseProduct(`<meta property="og:image" content="/a.jpg?x=1&amp;y=2">
    <script type="application/ld+json">{"@type":"Product","name":"Blue Kurta","image":["https://cdn.shop.test/k.jpg"]}</script>`, 'https://shop.test/p/1');
  assert.equal(p.title, 'Blue Kurta');
  assert.deepEqual(p.images, ['https://cdn.shop.test/k.jpg', 'https://shop.test/a.jpg?x=1&y=2']);
});

test('refuses internal addresses', async () => {
  const { isPublicAddress, safeGet } = await import('../lib/fetch.js');
  for (const ip of ['127.0.0.1', '10.1.2.3', '169.254.169.254', '192.168.0.5', '::1', '::ffff:127.0.0.1', 'fd00::1']) assert.equal(isPublicAddress(ip), false, ip);
  assert.equal(isPublicAddress('8.8.8.8'), true);
  await assert.rejects(safeGet('http://localhost/x'), /not allowed/);
  await assert.rejects(safeGet('file:///etc/passwd'));
});

test('AI try-on always uses the strict content filter', async () => {
  const { tryonRequest } = await import('../lib/api.js');
  const img = 'data:image/jpeg;base64,AA';
  const r = tryonRequest({ person: img, garment: img, category: 'tops', moderation_level: 'none' });
  assert.equal(r.inputs.moderation_level, 'conservative');
});

function flatLay(w, h, rects) {
  const data = new Uint8ClampedArray(w * h * 4);
  for (const [x0, y0, x1, y1] of rects) for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) data.set([200, 0, 0, 255], (y * w + x) * 4);
  return { data, width: w, height: h };
}

test('finds sleeves on tops and two legs on trousers', async () => {
  const { analyse } = await import('../js/warp.js');
  const tee = analyse(flatLay(200, 200, [[50, 0, 150, 200], [0, 0, 50, 60], [150, 0, 200, 60]]), 'top');
  assert.ok(tee.sleeves[0] && tee.sleeves[1]);
  assert.deepEqual(tee.body, [50, 149]);
  const jeans = analyse(flatLay(100, 200, [[10, 0, 90, 60], [10, 60, 40, 200], [60, 60, 90, 200]]), 'bottom');
  assert.equal(jeans.skirt, false);
});

test('a looser garment renders wider', async () => {
  const { analyse, buildMesh, render } = await import('../js/warp.js');
  const g = flatLay(100, 150, [[0, 0, 100, 150]]), info = analyse(g, 'top');
  const lm = Array.from({ length: 33 }, () => ({ x: .5, y: .5, z: 0 }));
  for (const [i, x, y] of [[12, .4, .3], [11, .6, .3], [24, .43, .6], [23, .57, .6], [14, .35, .45], [13, .65, .45], [16, .32, .58], [15, .68, .58]]) lm[i] = { x, y, z: 0 };
  const paint = ease => render({ width: 300, height: 300, data: new Uint8ClampedArray(360000) }, g, buildMesh(info, lm, 300, 300, { ease }));
  assert.ok(paint(1.3) > paint(1) && paint(1) > 500);
});

test('cuts a shirt off at the belt in a shop photo', async () => {
  const { waistline } = await import('../js/worn.js');
  const g = flatLay(100, 200, [[20, 20, 80, 200]]);
  for (let y = 120; y < 200; y++) for (let x = 20; x < 80; x++) g.data.set([20, 20, 20, 255], (y * 100 + x) * 4);
  assert.equal(waistline(g, 50, 20, 30, 130), 120);
});

test('keeps the body upright when the webcam cannot see the hips', async () => {
  const { steadyPose } = await import('../js/worn.js');
  const lm = Array.from({ length: 33 }, () => ({ x: .9, y: 1.6, z: 0, visibility: .1 }));
  lm[11] = { x: .65, y: .6, visibility: 1 }; lm[12] = { x: .35, y: .6, visibility: 1 };
  const out = steadyPose(lm, 960, 540);
  assert.ok(out[23].y > .6 && Math.abs((out[23].x + out[24].x) / 2 - .5) < .01);
});
