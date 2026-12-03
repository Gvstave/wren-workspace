import dns from 'node:dns';
import net from 'node:net';
import { fetch, Agent } from 'undici';

// When the server fetches a page for a user, it must never be tricked into reading
// private or internal addresses (this attack is called SSRF).

export class FetchError extends Error {}   // message is safe to show to the user

function isBlockedV4(ip) {
  const [a, b] = ip.split('.').map(Number);
  return (
    a === 0 || a === 10 || a === 127 ||
    (a === 100 && b >= 64 && b <= 127) ||    // carrier-grade NAT
    (a === 169 && b === 254) ||              // link-local, includes cloud metadata at 169.254.169.254
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) ||
    (a === 192 && b === 0) ||
    (a === 198 && (b === 18 || b === 19)) ||
    a >= 224                                  // multicast and reserved
  );
}
function isBlockedV6(ip) {
  const l = ip.toLowerCase();
  if (l === '::' || l === '::1') return true;
  if (l.startsWith('::ffff:')) {              // IPv4 written inside IPv6
    const v4 = l.slice(7);
    return net.isIPv4(v4) ? isBlockedV4(v4) : true;
  }
  return /^(fc|fd|fe[89ab]|ff)/.test(l);      // unique-local, link-local, multicast
}
export const isBlockedIp = (ip) => (net.isIPv4(ip) ? isBlockedV4(ip) : net.isIPv6(ip) ? isBlockedV6(ip) : true);

// Checked at connection time, so a DNS answer that changes between our check and
// the real connection (DNS rebinding) cannot sneak through.
function safeLookup(hostname, options, cb) {
  dns.lookup(hostname, { ...options, all: true }, (err, addrs) => {
    if (err) return cb(err);
    if (!addrs.length || addrs.some((a) => isBlockedIp(a.address))) {
      return cb(new FetchError('That address is not allowed.'));
    }
    if (options.all) return cb(null, addrs);
    cb(null, addrs[0].address, addrs[0].family);
  });
}

const agent = new Agent({
  connect: { lookup: safeLookup, timeout: 8000 },
  headersTimeout: 8000,
  bodyTimeout: 8000,
});

const MAX_BYTES = 1024 * 1024;   // read at most 1 MB per page
const MAX_REDIRECTS = 3;

function checkUrl(u) {
  if (!['http:', 'https:'].includes(u.protocol)) throw new FetchError('Only http and https links are supported.');
  if (u.port && !['80', '443'].includes(u.port)) throw new FetchError('That port is not allowed.');
  if (u.username || u.password) throw new FetchError('Links with a username or password are not allowed.');
  const host = u.hostname.replace(/^\[|\]$/g, '');
  if (net.isIP(host) && isBlockedIp(host)) throw new FetchError('That address is not allowed.');   // IP literals skip DNS
  if (host === 'localhost' || host.endsWith('.localhost') || host.endsWith('.internal')) throw new FetchError('That address is not allowed.');
}

export async function fetchPage(rawUrl) {
  let current;
  try { current = new URL(rawUrl); } catch { throw new FetchError('Enter a full link starting with https://'); }

  try {
    for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
      checkUrl(current);
      const res = await fetch(current, {
        dispatcher: agent,
        redirect: 'manual',                       // every redirect target is checked again
        signal: AbortSignal.timeout(10000),
        headers: { 'user-agent': 'WrenBot/1.0', accept: 'text/html,text/plain;q=0.9' },
      });

      const location = res.headers.get('location');
      if (res.status >= 300 && res.status < 400 && location) {
        await res.body?.cancel();
        current = new URL(location, current);
        continue;
      }
      if (!res.ok) { await res.body?.cancel(); throw new FetchError(`That page returned an error (${res.status}).`); }

      const type = (res.headers.get('content-type') || '').toLowerCase();
      if (!type.includes('text/html') && !type.includes('text/plain')) {
        await res.body?.cancel();
        throw new FetchError('That link is not a web page or text file.');
      }

      const reader = res.body.getReader();
      const parts = [];
      let size = 0;
      while (size < MAX_BYTES) {
        const { done, value } = await reader.read();
        if (done) break;
        parts.push(value);
        size += value.length;
      }
      await reader.cancel().catch(() => {});
      const body = new TextDecoder('utf-8').decode(Buffer.concat(parts));
      return { html: body, isHtml: type.includes('text/html'), finalUrl: current.toString() };
    }
    throw new FetchError('That link redirects too many times.');
  } catch (err) {
    if (err instanceof FetchError) throw err;
    if (err.cause instanceof FetchError) throw err.cause;
    throw new FetchError('Could not reach that page. Check the link and try again.');
  }
}
