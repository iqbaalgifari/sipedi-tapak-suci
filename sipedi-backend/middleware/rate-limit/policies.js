// Satu-satunya tempat angka limit. Sumber: RATE_LIMITING.md bagian 3.
// Ubah angka di sini setelah melihat log trafik asli.
//
// algo : 'tb' = token bucket, 'fw' = fixed window
// key  : 'ip' | 'user' | 'admin' | 'global' | 'user_param'
// fail : 'open' (default) = lanjut tanpa limit saat Redis mati
//        'closed'         = tolak dengan 503 saat Redis mati

// Auto-ban IP: lebih dari `maxViolations` respons 429 dalam `windowSec` -> ban `banSec`.
export const AUTO_BAN = { maxViolations: 20, windowSec: 600, banSec: 3600 };

export const POLICIES = {
  // ---- Token bucket ----
  GLOBAL_IP: { algo: 'tb', key: 'ip', capacity: 200, refillPerSec: 5 },
  REFRESH: { algo: 'tb', key: 'ip', capacity: 10, refillPerSec: 0.5 },
  GOOGLE_AUTH: { algo: 'tb', key: 'ip', capacity: 10, refillPerSec: 0.1 },
  ARGON_GUARD: { algo: 'tb', key: 'global', capacity: 10, refillPerSec: 2 },

  USER_READ: { algo: 'tb', key: 'user', capacity: 60, refillPerSec: 1 },
  USER_WRITE: { algo: 'tb', key: 'user', capacity: 20, refillPerSec: 0.5 },
  USER_HEAVY: { algo: 'tb', key: 'user', capacity: 10, refillPerSec: 0.2 },
  // user id + martialArtId; sesuaikan dengan interval kirim di aplikasi mobile
  TRAINING_TIME: { algo: 'tb', key: 'user_param', param: 'martialArtId', capacity: 5, refillPerSec: 0.1 },

  PUBLIC_READ: { algo: 'tb', key: 'ip', capacity: 60, refillPerSec: 1 },
  PUBLIC_SEARCH: { algo: 'tb', key: 'ip', capacity: 20, refillPerSec: 0.5 },

  ADMIN_READ: { algo: 'tb', key: 'admin', capacity: 60, refillPerSec: 2 },
  ADMIN_HEAVY: { algo: 'tb', key: 'admin', capacity: 15, refillPerSec: 1 },
  ADMIN_WRITE: { algo: 'tb', key: 'admin', capacity: 30, refillPerSec: 0.5 },

  // ---- Fixed window ----
  REGISTER: { algo: 'fw', key: 'ip', limit: 5, windowSec: 3600 },
  RESET_PASSWORD: { algo: 'fw', key: 'ip', limit: 5, windowSec: 900, fail: 'closed' },
  PASSWORD_CHANGE: { algo: 'fw', key: 'user', limit: 5, windowSec: 900 },
  UPLOAD_USER: { algo: 'fw', key: 'user', limit: 5, windowSec: 3600 },
  ADMIN_UPLOAD: { algo: 'fw', key: 'admin', limit: 30, windowSec: 600 },
  ADMIN_DELETE: { algo: 'fw', key: 'admin', limit: 20, windowSec: 60 },

  // ---- Policy khusus (logikanya ada di guards.js) ----
  LOGIN: {
    fail: 'closed',
    windowSec: 900, // sliding window counter
    emailLimit: 5, // gagal / jendela / email
    adminEmailLimit: 3, // untuk header x-client-platform: admin
    ipLimit: 30, // gagal / jendela / IP
    lockTiersSec: [60, 300, 1800], // kunci progresif: 1 menit, 5 menit, 30 menit
    strikeTtlSec: 86400, // hitungan strike direset setelah 24 jam tanpa kegagalan
  },
  OTP_SEND: {
    fail: 'closed',
    emailLimit: 3,
    emailWindowSec: 600,
    ipLimit: 10,
    ipWindowSec: 3600,
    userLimit: 3, // khusus change-email/request
    userWindowSec: 3600,
  },
  OTP_VERIFY: {
    fail: 'closed',
    attemptLimit: 5, // tebakan salah per OTP
    attemptTtlSec: 180, // = umur OTP
    ipLimit: 30,
    ipWindowSec: 900,
  },
};
