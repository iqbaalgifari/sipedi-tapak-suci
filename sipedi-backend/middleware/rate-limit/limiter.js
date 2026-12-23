import { POLICIES } from './policies.js';
import { fixedWindow, tokenBucket } from './algorithms.js';
import { reject, redisFailure, setRateHeaders } from './respond.js';
import { getClientIp, log, wrap } from './utils.js';

let warnedMissingUser = false;

// Menentukan "siapa yang dihitung" sesuai bagian 2 RATE_LIMITING.md.
function resolveIdentity(req, policy) {
  const ip = getClientIp(req);
  switch (policy.key) {
    case 'ip':
      return { label: 'ip', id: ip };
    case 'global':
      return { label: 'global', id: 'global' };
    case 'user':
    case 'admin':
    case 'user_param': {
      const uid = req.user?.id;
      if (uid == null) {
        // Policy per-user dipasang sebelum VerifyAccessToken. Jatuh ke IP supaya tidak error.
        if (!warnedMissingUser) {
          warnedMissingUser = true;
          log.warn('req.user.id tidak ada: policy per-user dipasang sebelum verifikasi token? Memakai IP.');
        }
        return { label: 'ip', id: ip };
      }
      const label = policy.key === 'admin' ? 'admin' : 'user';
      if (policy.key === 'user_param') {
        return { label, id: `${uid}:${req.params?.[policy.param] ?? 'none'}` };
      }
      return { label, id: String(uid) };
    }
    default:
      throw new Error(`Kunci pembatas tidak dikenal: ${policy.key}`);
  }
}

// Pabrik middleware untuk semua policy token bucket dan fixed window sederhana.
export function limiter(policyName) {
  const policy = POLICIES[policyName];
  if (!policy || !['tb', 'fw'].includes(policy.algo)) {
    throw new Error(`Policy "${policyName}" tidak bisa dibuat lewat limiter()`);
  }

  return wrap(async function rateLimitMiddleware(req, res, next) {
    let result;
    let who;
    try {
      const { label, id } = resolveIdentity(req, policy);
      who = `${label}=${id}`;
      result =
        policy.algo === 'tb'
          ? await tokenBucket({ key: `rl:tb:${policyName}:${id}`, capacity: policy.capacity, refillPerSec: policy.refillPerSec })
          : await fixedWindow({ policy: policyName, idLabel: label, id, limit: policy.limit, windowSec: policy.windowSec });
    } catch (err) {
      if (redisFailure(req, res, policyName, err)) return;
      return next();
    }

    if (!result.allowed) {
      // Hanya policy ber-kunci IP yang ikut memicu auto-ban. Policy per-user/admin/global tidak:
      // satu klien yang terlalu rajin (atau bucket global yang habis) tidak boleh membuat
      // seluruh IP, yang bisa dipakai bersama banyak pengguna seluler (CGNAT), ikut diban.
      if (reject(req, res, { policy: policyName, who, countViolation: policy.key === 'ip', ...result })) return;
    } else {
      setRateHeaders(res, result);
    }
    return next();
  });
}
