// Semua operasi baca-ubah-tulis berjalan sebagai satu skrip Lua (atomik).
// Dua request bersamaan tidak bisa sama-sama lolos.

// Token bucket. Waktu diambil dari Redis (TIME), jadi tidak terpengaruh jam aplikasi.
// ARGV: kapasitas, isi-ulang/detik, biaya, ttl detik
// Hasil: { 1=lolos | 0=ditolak, sisa token, tunggu (ms), sampai penuh (ms) }
const tokenBucketBody = (k) => `
local capacity = tonumber(ARGV[1])
local rate = tonumber(ARGV[2])
local cost = tonumber(ARGV[3])
local ttl = tonumber(ARGV[4])
local t = redis.call('TIME')
local now = tonumber(t[1]) * 1000 + math.floor(tonumber(t[2]) / 1000)
local data = redis.call('HMGET', KEYS[${k}], 'tokens', 'ts')
local tokens = tonumber(data[1])
local ts = tonumber(data[2])
if tokens == nil or ts == nil then
  tokens = capacity
  ts = now
end
local elapsed = now - ts
if elapsed < 0 then elapsed = 0 end
tokens = math.min(capacity, tokens + (elapsed / 1000) * rate)
local allowed = 0
local retry_ms = 0
if tokens >= cost then
  tokens = tokens - cost
  allowed = 1
else
  retry_ms = math.ceil((cost - tokens) / rate * 1000)
end
redis.call('HSET', KEYS[${k}], 'tokens', tostring(tokens), 'ts', tostring(now))
redis.call('EXPIRE', KEYS[${k}], ttl)
local reset_ms = math.ceil((capacity - tokens) / rate * 1000)
return {allowed, math.floor(tokens), retry_ms, reset_ms}
`;

export const SCRIPTS = {
  // KEYS[1]=bucket
  rlTokenBucket: {
    keys: 1,
    lua: tokenBucketBody(1),
  },

  // GLOBAL_IP: cek ban dan token bucket dalam satu round-trip.
  // KEYS[1]=ban:ip:<ip>, KEYS[2]=bucket. Elemen pertama hasil: 2 = IP sedang diban.
  rlGlobalIp: {
    keys: 2,
    lua: `
local ban = redis.call('PTTL', KEYS[1])
if ban > 0 then
  return {2, 0, ban, ban}
end
${tokenBucketBody(2)}`,
  },

  // Counter dengan TTL (dipakai fixed window, sliding window, dan attempt OTP).
  // KEYS[1]=counter, ARGV[1]=ttl detik. Hasil: { nilai, sisa TTL (ms) }
  rlCounter: {
    keys: 1,
    lua: `
local c = redis.call('INCR', KEYS[1])
if redis.call('TTL', KEYS[1]) < 0 then
  redis.call('EXPIRE', KEYS[1], ARGV[1])
end
return {c, redis.call('PTTL', KEYS[1])}
`,
  },

  // Catat satu login gagal + kunci progresif.
  // KEYS: 1=email jendela ini, 2=email jendela lalu, 3=ip jendela ini, 4=strike, 5=lock
  // ARGV: 1=ttl jendela, 2=batas email, 3=fraksi jendela berjalan, 4=ttl strike, 5..7=durasi kunci
  // Hasil: { hitungan email, hitungan ip, detik kunci (0 = tidak dikunci) }
  rlLoginFail: {
    keys: 5,
    lua: `
local ecur = redis.call('INCR', KEYS[1])
if redis.call('TTL', KEYS[1]) < 0 then redis.call('EXPIRE', KEYS[1], ARGV[1]) end
local icur = redis.call('INCR', KEYS[3])
if redis.call('TTL', KEYS[3]) < 0 then redis.call('EXPIRE', KEYS[3], ARGV[1]) end
local eprev = tonumber(redis.call('GET', KEYS[2])) or 0
local frac = tonumber(ARGV[3])
local est = eprev * (1 - frac) + ecur
local lock = 0
if est >= tonumber(ARGV[2]) then
  local strikes = redis.call('INCR', KEYS[4])
  redis.call('EXPIRE', KEYS[4], ARGV[4])
  local idx = strikes
  if idx > 3 then idx = 3 end
  lock = tonumber(ARGV[4 + idx])
  redis.call('SET', KEYS[5], strikes, 'EX', lock)
end
return {ecur, icur, lock}
`,
  },

  // Catat respons 429 untuk auto-ban IP.
  // KEYS[1]=rl:viol:<ip>, KEYS[2]=ban:ip:<ip>; ARGV: 1=jendela, 2=ambang, 3=lama ban
  rlViolation: {
    keys: 2,
    lua: `
local c = redis.call('INCR', KEYS[1])
if c == 1 then redis.call('EXPIRE', KEYS[1], ARGV[1]) end
if c > tonumber(ARGV[2]) then
  redis.call('SET', KEYS[2], '1', 'EX', ARGV[3], 'NX')
end
return c
`,
  },
};
