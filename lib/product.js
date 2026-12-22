// Finds the product pictures in a shop page using the tags shops publish for link previews and search.
const decode = s => s.replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#x2F;/gi, '/').replace(/&#39;/g, "'");

export function parseProduct(html, baseUrl) {
  const images = [];
  let title = '';
  const add = v => {
    if (Array.isArray(v)) return v.forEach(add);
    if (v && typeof v === 'object') return add(v.url ?? v.contentUrl);
    if (typeof v !== 'string' || !v) return;
    try {
      const u = new URL(decode(v), baseUrl);
      if (/^https?:$/.test(u.protocol) && !images.includes(u.href)) images.push(u.href);
    } catch { /* ignore bad URLs */ }
  };
  const walk = n => {
    if (Array.isArray(n)) return n.forEach(walk);
    if (!n || typeof n !== 'object') return;
    if ([n['@type']].flat().some(t => t === 'Product' || t === 'ProductGroup')) { title ||= String(n.name ?? ''); add(n.image); }
    Object.values(n).forEach(walk);
  };
  for (const [, json] of html.matchAll(/<script[^>]+application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)) {
    try { walk(JSON.parse(json)); } catch { /* shops sometimes publish broken JSON */ }
  }
  for (const [tag] of html.matchAll(/<(meta|link)\b[^>]*>/gi)) {
    const attr = n => tag.match(new RegExp(`\\b${n}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`, 'i'))?.slice(1).find(x => x !== undefined);
    const key = (attr('property') ?? attr('name') ?? attr('rel') ?? '').toLowerCase();
    if (['og:image', 'og:image:secure_url', 'twitter:image'].includes(key)) add(attr('content'));
    if (key === 'image_src') add(attr('href'));
    if (key === 'og:title') title ||= attr('content') ?? '';
  }
  title ||= html.match(/<title[^>]*>([^<]*)/i)?.[1] ?? '';
  return { title: decode(title).trim().slice(0, 200), images: images.slice(0, 8) };
}
