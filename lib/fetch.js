// Fetches public web pages and images for the link try-on. Refuses private/internal addresses.
import http from 'node:http';
import https from 'node:https';
import dns from 'node:dns';
import net from 'node:net';
import zlib from 'node:zlib';

const blocked = new net.BlockList();
for (const [a, p] of [['0.0.0.0', 8], ['10.0.0.0', 8], ['100.64.0.0', 10], ['127.0.0.0', 8], ['169.254.0.0', 16], ['172.16.0.0', 12],
  ['192.0.0.0', 24], ['192.168.0.0', 16], ['198.18.0.0', 15], ['224.0.0.0', 4], ['240.0.0.0', 4]]) blocked.addSubnet(a, p);
// IPv6: only global unicast (2000::/3) is allowed.
const global6 = new net.BlockList(); global6.addSubnet('2000::', 3, 'ipv6');

export function isPublicAddress(ip) {
  const v = net.isIP(ip);
  if (v === 4) return !blocked.check(ip);
  return v === 6 && global6.check(ip, 'ipv6') && !ip.toLowerCase().startsWith('2002:');
}

// Checked at connect time, so a name cannot resolve to something else afterwards.
function safeLookup(host, opts, cb) {
  dns.lookup(host, { ...opts, all: true }, (err, list) => {
    if (err) return cb(err);
    if (!list.length || list.some(a => !isPublicAddress(a.address))) return cb(new Error('That address is not allowed.'));
    opts.all ? cb(null, list) : cb(null, list[0].address, list[0].family);
  });
}

export function safeGet(link, { maxBytes = 8e6, redirects = 4 } = {}) {
  return new Promise((resolve, reject) => {
    let url;
    try { url = new URL(link); } catch { return reject(new Error('That is not a valid link.')); }
    const host = url.hostname.replace(/^\[|\]$/g, '');
    if (!['http:', 'https:'].includes(url.protocol) || url.port || (net.isIP(host) && !isPublicAddress(host)))
      return reject(new Error('Only public web links are allowed.'));
    const req = (url.protocol === 'https:' ? https : http).get(url, {
      lookup: safeLookup, signal: AbortSignal.timeout(15000),
      headers: { 'User-Agent': 'VirtualFittingRoom/1.0', Accept: 'text/html,image/*;q=0.9', 'Accept-Encoding': 'gzip, br' },
    }, res => {
      const { statusCode: code, headers } = res;
      if (code >= 300 && code < 400 && headers.location) {
        res.resume();
        if (!redirects) return reject(new Error('Too many redirects.'));
        return resolve(safeGet(new URL(headers.location, url).href, { maxBytes, redirects: redirects - 1 }));
      }
      if (code !== 200) { res.resume(); return reject(new Error(`The shop refused the request (status ${code}).`)); }
      const enc = headers['content-encoding'];
      const stream = enc === 'gzip' ? res.pipe(zlib.createGunzip()) : enc === 'br' ? res.pipe(zlib.createBrotliDecompress()) : res;
      const parts = []; let size = 0;
      stream.on('data', d => {
        size += d.length;
        if (size > maxBytes) { req.destroy(); return reject(new Error('That file is too large.')); }
        parts.push(d);
      });
      stream.on('end', () => resolve({ body: Buffer.concat(parts), type: (headers['content-type'] || '').split(';')[0], url: url.href }));
      stream.on('error', reject);
    });
    req.on('error', reject);
  });
}
