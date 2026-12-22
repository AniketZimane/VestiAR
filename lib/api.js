// /api routes: product link reader, image proxy and optional AI try-on (FASHN).
import { safeGet } from './fetch.js';
import { parseProduct } from './product.js';

const KEY = () => process.env.FASHN_API_KEY;
const send = (res, code, data) => { res.writeHead(code, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(data)); };

async function fashn(path, body) {
  const r = await fetch('https://api.fashn.ai/v1' + path, {
    method: body ? 'POST' : 'GET', signal: AbortSignal.timeout(30000),
    headers: { Authorization: `Bearer ${KEY()}`, 'Content-Type': 'application/json' },
    body: body && JSON.stringify(body),
  });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(data.message || data.error?.message || `Try-on service error ${r.status}`);
  return data;
}

async function readJson(req, limit = 12e6) {
  const parts = []; let size = 0;
  for await (const d of req) { if ((size += d.length) > limit) throw new Error('Photo is too large.'); parts.push(d); }
  return JSON.parse(Buffer.concat(parts));
}

const isImage = s => typeof s === 'string' && /^data:image\/(png|jpeg|webp);base64,/.test(s);

export function tryonRequest({ person, garment, category }) {
  if (!isImage(person) || !isImage(garment)) throw new Error('A person photo and a garment picture are required.');
  return { model_name: 'tryon-v1.6', inputs: {
    model_image: person, garment_image: garment,
    category: ['tops', 'bottoms', 'one-pieces'].includes(category) ? category : 'auto',
    moderation_level: 'conservative', // fixed on purpose: blocks underwear, swimwear and revealing outfits
    return_base64: true,
  } };
}

export async function handleApi(req, res, url) {
  try {
    // Only this app, opened on this computer, may use the API (it can spend credits).
    const host = req.headers.host ?? '';
    if (!/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host)) return send(res, 403, { error: 'Open the app on localhost.' });
    if (req.headers.origin && req.headers.origin !== `http://${host}`) return send(res, 403, { error: 'Cross-site request refused.' });
    if (req.headers['sec-fetch-site'] === 'cross-site') return send(res, 403, { error: 'Cross-site request refused.' });

    if (url.pathname === '/api/config') return send(res, 200, { ai: !!KEY() });
    if (url.pathname === '/api/product') {
      const page = await safeGet(url.searchParams.get('url'));
      if (page.type.startsWith('image/')) return send(res, 200, { title: '', images: [page.url] });
      const found = parseProduct(page.body.toString('utf8'), page.url);
      if (!found.images.length) throw new Error('No product picture found on that page.');
      return send(res, 200, found);
    }
    if (url.pathname === '/api/image') {
      const img = await safeGet(url.searchParams.get('url'));
      if (!/^image\/(png|jpeg|webp|gif|avif)$/.test(img.type)) throw new Error('That link is not a picture.');
      res.writeHead(200, { 'Content-Type': img.type, 'X-Content-Type-Options': 'nosniff' });
      return res.end(img.body);
    }
    if (url.pathname === '/api/tryon' && req.method === 'POST') {
      if (!KEY()) throw new Error('AI try-on is off. Start the server with FASHN_API_KEY set.');
      if (req.headers['content-type'] !== 'application/json') throw new Error('Bad request.');
      const out = await fashn('/run', tryonRequest(await readJson(req)));
      if (!out.id) throw new Error(out.error?.message || 'The try-on service did not accept the request.');
      return send(res, 200, { id: out.id });
    }
    const status = url.pathname.match(/^\/api\/tryon\/([\w-]+)$/);
    if (status && KEY()) {
      const s = await fashn('/status/' + status[1]);
      return send(res, 200, { status: s.status, image: s.output?.[0], error: s.error?.message });
    }
    send(res, 404, { error: 'Not found' });
  } catch (e) { send(res, 400, { error: e.message }); }
}
