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
