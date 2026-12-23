import { config } from './config.js';
import { POLICIES } from './policies.js';
import { getRedis } from './redis.js';
import { bucketTtl, fixedWindow, slidingStatus, swKey, windowOf } from './algorithms.js';
import { reject, redisFailure, setRateHeaders } from './respond.js';
import { getClientIp, log, normalizeEmail } from './utils.js';

const num = (v) => Number(v) || 0;
const safeCall = async (fn) => {
  try {
    await fn?.();
  } catch (err) {
    log.error(`callback onExhausted gagal: ${err?.message || err}`);
  }
};

// =========================================================================
// GLOBAL_IP: token bucket per IP + tolak IP yang sedang diban (satu round-trip)
// =========================================================================

export async function globalIpGuard(req, res, next) {
  const p = POLICIES.GLOBAL_IP;
  const ip = getClientIp(req);

  let status, remaining, retryMs, resetMs;
  try {
    [status, remaining, retryMs, resetMs] = await getRedis().rlGlobalIp(
      `ban:ip:${ip}`,
      `rl:tb:GLOBAL_IP:${ip}`,
      p.capacity,
      p.refillPerSec,
      1,
      bucketTtl(p),
    );
  } catch (err) {
    if (redisFailure(req, res, 'GLOBAL_IP', err)) return;
    return next();
  }

  if (status === 2) {
    // IP diban: jangan hitung sebagai pelanggaran baru supaya ban tidak diperpanjang terus
    const retryAfter = Math.max(1, Math.ceil(retryMs / 1000));
    if (reject(req, res, { policy: 'GLOBAL_IP', retryAfter, who: `ip=${ip}`, detail: 'ip sedang diban', countViolation: false })) return;
    return next();
  }
  if (status === 0) {
    const retryAfter = Math.max(1, Math.ceil(retryMs / 1000));
    if (reject(req, res, { policy: 'GLOBAL_IP', retryAfter, limit: p.capacity, remaining: 0, reset: Math.ceil(resetMs / 1000), who: `ip=${ip}` })) return;
    return next();
  }
  setRateHeaders(res, { limit: p.capacity, remaining, reset: Math.ceil(resetMs / 1000) });
  return next();
}

// =========================================================================
// LOGIN: sliding window counter (email + IP) + kunci progresif
// Middleware hanya MEMERIKSA. Kegagalan dicatat controller lewat recordLoginFailure().
// =========================================================================

const isAdminPlatform = (req) => String(req.headers?.['x-client-platform'] ?? '').trim().toLowerCase() === 'admin';

export async function loginGuard(req, res, next) {
  const p = POLICIES.LOGIN;
  const ip = getClientIp(req);
  const email = normalizeEmail(req.body?.email);
  const emailLimit = isAdminPlatform(req) ? p.adminEmailLimit : p.emailLimit;
  const { start, elapsed } = windowOf(p.windowSec);
  const prevStart = start - p.windowSec;

  let counts, lockPttl;
  try {
    const redis = getRedis();
    const keys = [];
    if (email) keys.push(swKey('LOGIN', 'email', email, start), swKey('LOGIN', 'email', email, prevStart));
    keys.push(swKey('LOGIN', 'ip', ip, start), swKey('LOGIN', 'ip', ip, prevStart));
    [counts, lockPttl] = await Promise.all([redis.mget(...keys), email ? redis.pttl(`lock:login:${email}`) : -2]);
  } catch (err) {
    if (redisFailure(req, res, 'LOGIN', err)) return;
    return next();
  }

  const c = counts.map(num);
  const ipStat = slidingStatus({ cur: c[c.length - 2], prev: c[c.length - 1], limit: p.ipLimit, windowSec: p.windowSec, elapsed });
  const emailStat = email ? slidingStatus({ cur: c[0], prev: c[1], limit: emailLimit, windowSec: p.windowSec, elapsed }) : null;

  // 1) sedang dikunci (progresif)
  if (lockPttl > 0) {
    const lockRetry = Math.ceil(lockPttl / 1000);
    const retryAfter = Math.max(lockRetry, emailStat?.retryAfter ?? 0);
    if (reject(req, res, { policy: 'LOGIN', retryAfter, limit: emailLimit, who: `email=${email}`, detail: 'akun dikunci sementara' })) return;
    return next();
  }
  // 2) batas per email
  if (emailStat?.blocked) {
    if (reject(req, res, { policy: 'LOGIN', retryAfter: emailStat.retryAfter, limit: emailLimit, who: `email=${email}`, detail: 'batas gagal per email' })) return;
    return next();
  }
  // 3) batas per IP
  if (ipStat.blocked) {
    if (reject(req, res, { policy: 'LOGIN', retryAfter: ipStat.retryAfter, limit: p.ipLimit, who: `ip=${ip}`, detail: 'batas gagal per IP' })) return;
    return next();
  }

  const shown = emailStat ?? ipStat;
  setRateHeaders(res, { limit: shown.limit, remaining: shown.remaining, reset: shown.reset });
  return next();
}

// Panggil dari controller Login SETIAP KALI login gagal (password salah / email tidak terdaftar).
// Tidak melempar error: kalau Redis bermasalah, login tetap dijawab seperti biasa.
export async function recordLoginFailure(req, emailInput) {
  const p = POLICIES.LOGIN;
  try {
    const ip = getClientIp(req);
    const email = normalizeEmail(emailInput ?? req.body?.email);
    const emailLimit = isAdminPlatform(req) ? p.adminEmailLimit : p.emailLimit;
    const { start, frac } = windowOf(p.windowSec);
    const prevStart = start - p.windowSec;
    const ttl = p.windowSec * 2;
    const redis = getRedis();

    if (!email) {
      await redis.rlCounter(swKey('LOGIN', 'ip', ip, start), ttl);
      return { locked: false, lockSeconds: 0 };
    }
    const [emailCount, ipCount, lockSeconds] = await redis.rlLoginFail(
      swKey('LOGIN', 'email', email, start),
      swKey('LOGIN', 'email', email, prevStart),
      swKey('LOGIN', 'ip', ip, start),
      `lock:strike:login:${email}`,
      `lock:login:${email}`,
      ttl,
      emailLimit,
      frac,
      p.strikeTtlSec,
      ...p.lockTiersSec,
    );
    return { locked: lockSeconds > 0, lockSeconds, emailCount, ipCount };
  } catch (err) {
    log.error(`recordLoginFailure gagal: ${err?.message || err}`);
    return null;
  }
}

// =========================================================================
// OTP
// =========================================================================

export const defaultGetEmail = (req) => req.body?.email ?? req.body?.newEmail ?? req.body?.new_email;

// Counter tebakan: rl:otp:<scope>:<identitas>. Untuk change-email, identitasnya user id
// (email di body bisa diisi sembarang oleh penyerang yang sudah login).
export const attemptIdentity = (req, scope, email) => {
  if (scope === 'change-email' && req.user?.id != null) return `user-${req.user.id}`;
  return email || `ip-${getClientIp(req)}`;
};
export const attemptKey = (scope, id) => `rl:otp:${scope}:${id}`;

// ---- OTP_SEND ------------------------------------------------------------

// Mengembalikan true jika boleh mengirim OTP. Kalau tidak boleh, respons 429/503 SUDAH dikirim
// dan hasilnya false (controller cukup `return`). Urutan: IP -> email -> user, supaya satu IP
// yang membanjiri tidak menghabiskan kuota email milik korban.
export async function consumeOtpSend(req, res, { email, scope = 'auth', perUser = false } = {}) {
  const p = POLICIES.OTP_SEND;
  const ip = getClientIp(req);
  const normEmail = normalizeEmail(email);
  const uid = req.user?.id;

  const checks = [{ label: 'ip', id: ip, limit: p.ipLimit, windowSec: p.ipWindowSec }];
  if (normEmail) checks.push({ label: 'email', id: normEmail, limit: p.emailLimit, windowSec: p.emailWindowSec });
  if (perUser && uid != null) checks.push({ label: 'user', id: String(uid), limit: p.userLimit, windowSec: p.userWindowSec });

  try {
    for (const chk of checks) {
      const r = await fixedWindow({ policy: 'OTP_SEND', idLabel: chk.label, id: chk.id, limit: chk.limit, windowSec: chk.windowSec });
      if (!r.allowed) {
        if (reject(req, res, { policy: 'OTP_SEND', retryAfter: r.retryAfter, limit: r.limit, remaining: 0, reset: r.reset, who: `${chk.label}=${chk.id}` })) return false;
        break; // mode log: cukup catat sekali
      }
    }
    // OTP baru akan dikirim -> hitungan tebakan untuk OTP lama dimulai dari nol
    await getRedis().del(attemptKey(scope, attemptIdentity(req, scope, normEmail)));
    return true;
  } catch (err) {
    return !redisFailure(req, res, 'OTP_SEND', err);
  }
}

export function otpSendGuard({ scope = 'auth', getEmail = defaultGetEmail, perUser = false } = {}) {
  return async function otpSend(req, res, next) {
    const ok = await consumeOtpSend(req, res, { email: getEmail(req), scope, perUser });
    if (ok) next();
  };
}

// ---- OTP_VERIFY ----------------------------------------------------------

// Middleware: batas per IP + memesan satu tebakan untuk OTP ini (atomik). Tebakan ke-6 dan
// seterusnya ditolak SEBELUM controller memeriksa OTP-nya.
export function otpVerifyGuard({ scope = 'auth', getEmail = defaultGetEmail } = {}) {
  return async function otpVerify(req, res, next) {
    const p = POLICIES.OTP_VERIFY;
    const ip = getClientIp(req);
    const email = normalizeEmail(getEmail(req));
    const key = attemptKey(scope, attemptIdentity(req, scope, email));

    let ipRes;
    let attempts = 0;
    let pttl = -1;
    try {
      ipRes = await fixedWindow({ policy: 'OTP_VERIFY', idLabel: 'ip', id: ip, limit: p.ipLimit, windowSec: p.ipWindowSec });
      if (ipRes.allowed) {
        // Tebakan DIPESAN di sini (INCR atomik) sebelum controller memeriksa OTP. Kalau hanya
        // dibaca, 100 request paralel semuanya lolos sebelum ada satu pun yang tercatat.
        [attempts, pttl] = await getRedis().rlCounter(key, p.attemptTtlSec);
        req.rateLimitOtp = { key, count: attempts, pttl };
      }
    } catch (err) {
      if (redisFailure(req, res, 'OTP_VERIFY', err)) return;
      return next();
    }

    if (!ipRes.allowed) {
      if (reject(req, res, { policy: 'OTP_VERIFY', retryAfter: ipRes.retryAfter, limit: ipRes.limit, remaining: 0, reset: ipRes.reset, who: `ip=${ip}` })) return;
      return next();
    }
    if (attempts > p.attemptLimit) {
      const retryAfter = Math.max(1, Math.ceil(pttl / 1000));
      if (reject(req, res, { policy: 'OTP_VERIFY', retryAfter, limit: p.attemptLimit, who: `otp=${scope}:${email ?? ip}`, detail: 'tebakan OTP habis' })) return;
      return next();
    }
    setRateHeaders(res, { limit: ipRes.limit, remaining: ipRes.remaining, reset: ipRes.reset });
    return next();
  };
}

// Panggil dari controller VerifyOtp / VerifyChangeEmail saat OTP SALAH.
// Tebakan ke-5 menjalankan onExhausted (hapus baris OTP di database) lalu membalas 429.
// Mengembalikan true bila respons sudah dikirim, jadi controller cukup `return`.
export async function recordOtpFailure(req, res, { scope = 'auth', email, onExhausted } = {}) {
  const p = POLICIES.OTP_VERIFY;
  const key = attemptKey(scope, attemptIdentity(req, scope, normalizeEmail(email ?? defaultGetEmail(req))));

  let count;
  let pttl;
  try {
    const reserved = req.rateLimitOtp;
    if (reserved?.key === key) {
      // Tebakan ini sudah dihitung oleh middleware OTP_VERIFY; jangan dihitung dua kali.
      ({ count, pttl } = reserved);
    } else {
      [count, pttl] = await getRedis().rlCounter(key, p.attemptTtlSec);
    }
  } catch (err) {
    log.error(`recordOtpFailure gagal: ${err?.message || err}`);
    // fail-closed: tebakan tidak bisa dihitung, jadi OTP dibakar saja
    if (config.mode !== 'log') await safeCall(onExhausted);
    return reject(req, res, { policy: 'OTP_VERIFY', status: 503, detail: 'redis tidak tersedia' });
  }

  if (count < p.attemptLimit) return false;

  if (config.mode !== 'log') await safeCall(onExhausted);
  return reject(req, res, {
    policy: 'OTP_VERIFY',
    retryAfter: Math.max(1, Math.ceil(pttl / 1000)),
    limit: p.attemptLimit,
    who: `otp=${scope}`,
    detail: 'tebakan OTP habis',
  });
}

// Panggil saat OTP benar supaya hitungan tebakan dibersihkan.
export async function clearOtpAttempts(req, { scope = 'auth', email } = {}) {
  try {
    await getRedis().del(attemptKey(scope, attemptIdentity(req, scope, normalizeEmail(email ?? defaultGetEmail(req)))));
  } catch (err) {
    log.error(`clearOtpAttempts gagal: ${err?.message || err}`);
  }
}
