import { config } from './config.js';
import { AUTO_BAN, POLICIES } from './policies.js';
import { getRedis } from './redis.js';
import { getClientIp, log } from './utils.js';

// Tambahkan teks terjemahan untuk kedua key ini di file i18n.
export const MESSAGE_KEYS = {
  tooManyRequests: 'Terlalu banyak permintaan. Silakan coba lagi beberapa saat lagi.',
  unavailable: 'Layanan sedang tidak tersedia. Silakan coba lagi nanti.',
};

// Terjemahkan key bila proyek memakai i18next (req.t) atau paket i18n (req.__ / res.__).
// Kalau tidak ada, key dikirim apa adanya (seperti contoh di RATE_LIMITING.md).
// Sesuaikan dengan cara controller lain di proyek Anda menerjemahkan pesan.
export function translate(req, res, key) {
  for (const fn of [req?.t?.bind(req), req?.__?.bind(req), res?.__?.bind(res)]) {
    if (typeof fn !== 'function') continue;
    try {
      const text = fn(key);
      if (typeof text === 'string' && text && text !== key) return text;
    } catch {
      /* coba penerjemah berikutnya */
    }
  }
  return key;
}

export function setRateHeaders(res, { limit, remaining, reset } = {}) {
  if (res.headersSent) return;
  if (limit != null) res.setHeader('RateLimit-Limit', String(limit));
  if (remaining != null) res.setHeader('RateLimit-Remaining', String(remaining));
  if (reset != null) res.setHeader('RateLimit-Reset', String(reset));
}

// Setiap 429 yang kita kirim dihitung; IP yang terlalu sering kena akan diban di GLOBAL_IP.
// Di mode log, ban hanya dicatat ke dryrun:ban:ip:<ip> (tidak pernah dibaca GLOBAL_IP), supaya
// tidak ada ban "nyangkut" saat Anda berpindah ke mode enforce.
function noteViolation(req) {
  const ip = getClientIp(req);
  if (ip === 'unknown') return;
  const dry = config.mode === 'log';
  try {
    getRedis()
      .rlViolation(`rl:viol:${ip}`, `${dry ? 'dryrun:' : ''}ban:ip:${ip}`, AUTO_BAN.windowSec, AUTO_BAN.maxViolations, AUTO_BAN.banSec)
      .then((count) => {
        if (count === AUTO_BAN.maxViolations + 1) log.warn(`IP ${ip} ${dry ? 'AKAN diban' : 'diban'} ${AUTO_BAN.banSec} detik (terlalu banyak 429)`);
      })
      .catch(() => {});
  } catch {
    /* auto-ban bersifat best-effort */
  }
}

// Mengembalikan true jika respons benar-benar dikirim (mode enforce).
// Di mode log hanya mencatat dan mengembalikan false, jadi request diteruskan.
export function reject(req, res, opts) {
  const { policy, status = 429, retryAfter = 1, limit, remaining = 0, reset, who = '', detail = '', countViolation = true } = opts;

  if (config.mode === 'log') {
    const extra = [who, detail].filter(Boolean).join(', ');
    log.warn(`[log-only] ${policy} akan membalas ${status}${extra ? ` (${extra})` : ''}, retry_after=${retryAfter}s`);
    if (status === 429 && countViolation) noteViolation(req);
    return false;
  }

  if (status === 429) {
    res.setHeader('Retry-After', String(retryAfter));
    setRateHeaders(res, { limit, remaining, reset: reset ?? retryAfter });
    res.status(429).json({ status: 429, message: translate(req, res, MESSAGE_KEYS.tooManyRequests), retry_after: retryAfter });
    if (countViolation) noteViolation(req);
  } else {
    res.status(status).json({ status, message: translate(req, res, MESSAGE_KEYS.unavailable) });
  }
  return true;
}

let lastRedisFailureLog = 0;

// Redis bermasalah. Policy 'closed' menjawab 503 (return true), policy 'open' diteruskan (return false).
export function redisFailure(req, res, policy, err) {
  const now = Date.now();
  if (now - lastRedisFailureLog > 10_000) {
    lastRedisFailureLog = now;
    log.error(`Redis error pada policy ${policy}: ${err?.message || err}`);
  }
  if ((POLICIES[policy]?.fail ?? 'open') !== 'closed') return false;
  return reject(req, res, { policy, status: 503, detail: 'redis tidak tersedia' });
}
