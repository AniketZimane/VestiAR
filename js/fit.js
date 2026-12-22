// Compares a garment size with a body and recommends a size. Pure functions.
export const PREFERENCE = { slim: -4, regular: 0, relaxed: 6 }; // cm added to ideal ease

// Circumference regions: fabric stretch can absorb negative ease.
const GIRTH = new Set(['chest', 'waist', 'hip']);

export function regionFit(region, garmentCm, bodyCm, rule, stretch = 0, pref = 'regular') {
  const ease = garmentCm - bodyCm;
  const girth = GIRTH.has(region);
  const shift = girth ? PREFERENCE[pref] : 0;
  const give = girth ? garmentCm * stretch : 0;
  const min = rule.min + shift - give, ideal = rule.ideal + shift, max = rule.max + shift;
  let status, penalty;
  if (ease < min) { status = girth || region === 'shoulder' ? 'tight' : 'short'; penalty = 10 + (min - ease) * 2.5; }
  else if (ease > max) { status = girth || region === 'shoulder' ? 'loose' : 'long'; penalty = 6 + (ease - max); }
  else {
    status = girth && ease < ideal - (ideal - rule.min) * 0.5 ? 'snug' : 'good';
    penalty = Math.abs(ease - ideal) * 0.4;
  }
  return { region, garment: garmentCm, body: bodyCm, ease: Math.round(ease * 10) / 10, idealEase: ideal, status, penalty };
}

export function sizeFit(garment, size, body, { stretch = garment.stretch ?? 0, pref = 'regular' } = {}) {
  const spec = garment.sizes[size];
  const regions = Object.entries(garment.rules).map(([r, rule]) =>
    regionFit(r, spec[r], body[rule.body], rule, stretch, pref));
  const score = regions.reduce((s, r) => s + r.penalty * (garment.rules[r.region].weight ?? 1), 0);
  const wearable = !regions.some(r => r.status === 'tight');
  return { size, regions, score, wearable };
}

export function recommend(garment, body, opts) {
  const all = Object.keys(garment.sizes).map(s => sizeFit(garment, s, body, opts));
  const ranked = [...all].sort((a, b) => (b.wearable - a.wearable) || a.score - b.score);
  const [best, second] = ranked;
  let note;
  if (!best.wearable) note = 'No size in this chart fits comfortably; this is the closest.';
  else if (second?.wearable && second.score - best.score < 4) note = `Between sizes: ${second.size} is also a reasonable choice.`;
  else note = `${best.size} is the clearest match.`;
  return { best: best.size, note, fits: all };
}
