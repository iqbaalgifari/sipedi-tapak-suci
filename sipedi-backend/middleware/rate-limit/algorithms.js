import { getRedis } from './redis.js';

// ---- Token bucket -------------------------------------------------------

// TTL key ≈ 2 × (kapasitas ÷ isi ulang): cukup lama untuk terisi penuh, lalu key hilang sendiri.
export function bucketTtl({ capacity, refillPerSec }) {
  return Math.max(1, Math.ceil((2 * capacity) / refillPerSec));
}

export async function tokenBucket({ key, capacity, refillPerSec, cost = 1 }) {
  const [allowed, remaining, retryMs, resetMs] = await getRedis().rlTokenBucket(
    key,
    capacity,
    refillPerSec,
    cost,
    bucketTtl({ capacity, refillPerSec }),
  );
  const ok = allowed === 1;
  return {
    allowed: ok,
    limit: capacity,
    remaining,
    retryAfter: ok ? 0 : Math.max(1, Math.ceil(retryMs / 1000)),
    reset: Math.max(0, Math.ceil(resetMs / 1000)),
  };
}

// ---- Fixed window -------------------------------------------------------

// Key: rl:fw:<POLICY>:<label>:<id>:<awal jendela, epoch detik>
export async function fixedWindow({ policy, idLabel, id, limit, windowSec, nowMs = Date.now() }) {
  const nowSec = Math.floor(nowMs / 1000);
  const start = Math.floor(nowSec / windowSec) * windowSec;
  const key = `rl:fw:${policy}:${idLabel}:${id}:${start}`;
  const [count] = await getRedis().rlCounter(key, windowSec);
  const resetSec = Math.max(1, start + windowSec - nowSec);
  const ok = count <= limit;
  return {
    allowed: ok,
    count,
    limit,
    remaining: Math.max(0, limit - count),
    retryAfter: ok ? 0 : resetSec,
    reset: resetSec,
  };
}

// ---- Sliding window counter ---------------------------------------------

export function windowOf(windowSec, nowMs = Date.now()) {
  const nowSec = nowMs / 1000;
  const start = Math.floor(nowSec / windowSec) * windowSec;
  const elapsed = nowSec - start;
  return { start, elapsed, frac: elapsed / windowSec };
}

// Key: rl:sw:<POLICY>:<label>:<id>:<awal jendela>
export const swKey = (policy, label, id, start) => `rl:sw:${policy}:${label}:${id}:${start}`;

// Perkiraan hitungan = jendela lalu × (1 − bagian jendela yang sudah berjalan) + jendela ini.
// retryAfter = detik sampai perkiraan turun di bawah batas, bila tidak ada kegagalan baru.
export function slidingStatus({ cur, prev, limit, windowSec, elapsed }) {
  const est = prev * (1 - elapsed / windowSec) + cur;
  const blocked = est >= limit;
  let retryAfter = 0;
  if (blocked) {
    const t =
      cur >= limit
        ? windowSec - elapsed + (1 - limit / cur) * windowSec // tunggu jendela berganti, lalu meluruh
        : (1 - (limit - cur) / prev) * windowSec - elapsed; // meluruh di jendela yang sama
    retryAfter = Math.max(1, Math.ceil(t + 1e-6));
  }
  return {
    est,
    blocked,
    limit,
    remaining: Math.max(0, Math.floor(limit - est)),
    retryAfter,
    reset: Math.max(1, Math.ceil(windowSec - elapsed)),
  };
}
