import net from 'node:net';
import { config } from './config.js';

const PREFIX = '[rate-limit]';

// Ganti dengan logger proyek (winston/pino/dll) kalau ada.
export const log = {
  info: (...a) => console.log(PREFIX, ...a),
  warn: (...a) => console.warn(PREFIX, ...a),
  error: (...a) => console.error(PREFIX, ...a),
};

// Bungkus middleware async supaya error tidak membuat request menggantung (Express 4).
export const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

// ---- IP ----------------------------------------------------------------

function expandIPv6(input) {
  let ip = input.split('%')[0];
  const lastColon = ip.lastIndexOf(':');
  const tail = ip.slice(lastColon + 1);
  if (tail.includes('.')) {
    const o = tail.split('.').map(Number);
    ip = `${ip.slice(0, lastColon + 1)}${((o[0] << 8) | o[1]).toString(16)}:${((o[2] << 8) | o[3]).toString(16)}`;
  }
  const [head, rest] = ip.split('::');
  const h = head ? head.split(':') : [];
  let groups = h;
  if (rest !== undefined) {
    const r = rest ? rest.split(':') : [];
    groups = [...h, ...Array(Math.max(0, 8 - h.length - r.length)).fill('0'), ...r];
  }
  return groups.map((g) => g.toLowerCase().padStart(4, '0'));
}

// IPv4 apa adanya. IPv6 dikelompokkan per /64, karena satu pengguna IPv6 biasanya
// memegang seluruh blok /64 dan bisa berganti alamat sesuka hati.
export function normalizeIp(raw) {
  if (typeof raw !== 'string') return '';
  const ip = raw.trim();
  if (!ip) return '';
  if (net.isIPv4(ip)) return ip;
  if (!net.isIPv6(ip.split('%')[0])) return '';

  const g = expandIPv6(ip);
  if (g.length !== 8) return '';
  // IPv4-mapped (::ffff:a.b.c.d) -> IPv4 biasa
  if (g.slice(0, 5).every((x) => x === '0000') && g[5] === 'ffff') {
    const hi = parseInt(g[6], 16);
    const lo = parseInt(g[7], 16);
    return `${hi >> 8}.${hi & 255}.${lo >> 8}.${lo & 255}`;
  }
  return `v6-${g.slice(0, 4).join('-')}`;
}

// Di belakang Cloudflare Tunnel (BEHIND_CLOUDFLARE=true) baca CF-Connecting-IP,
// selain itu pakai req.ip. Pastikan app.set('trust proxy', true) sudah dipasang.
export function getClientIp(req) {
  const candidates = [];
  if (config.behindCloudflare) {
    const h = req.headers?.['cf-connecting-ip'];
    candidates.push(Array.isArray(h) ? h[0] : h);
  }
  candidates.push(req.ip, req.socket?.remoteAddress);
  for (const c of candidates) {
    const n = normalizeIp(c);
    if (n) return n;
  }
  return 'unknown';
}

// ---- Email -------------------------------------------------------------

export function normalizeEmail(value) {
  if (typeof value !== 'string') return null;
  const email = value.trim().toLowerCase();
  if (!email || email.length > 254) return null;
  return email;
}
