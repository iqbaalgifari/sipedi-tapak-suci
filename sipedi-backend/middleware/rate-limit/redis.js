import Redis from 'ioredis';
import { config } from './config.js'
import { SCRIPTS } from './scripts.js';
import { log } from './utils.js';

let client = null;
let lastErrorLog = 0;

// Klien dibuat saat pertama dipakai. `enableOfflineQueue: false` penting: kalau Redis mati,
// perintah langsung gagal (bukan menggantung), supaya fail-open / fail-closed bisa bekerja cepat.
export function getRedis() {
  if (client) return client;

  client = new Redis(config.redisUrl, {
    connectionName: 'tapak-suci-rate-limit',
    enableOfflineQueue: false,
    maxRetriesPerRequest: 1,
    commandTimeout: 1000,
    connectTimeout: 3000,
    retryStrategy: (times) => Math.min(times * 200, 3000),
  });

  for (const [name, def] of Object.entries(SCRIPTS)) {
    client.defineCommand(name, { numberOfKeys: def.keys, lua: def.lua });
  }

  client.on('error', (err) => {
    const now = Date.now();
    if (now - lastErrorLog > 10_000) {
      lastErrorLog = now;
      log.error(`Koneksi Redis bermasalah: ${err?.message || err}`);
    }
  });
  client.on('ready', () => log.info('Redis siap'));

  return client;
}

// Panggil sekali sebelum app.listen() supaya request pertama tidak menabrak koneksi yang belum siap.
// Tidak pernah melempar error: kalau Redis belum bisa dihubungi, hasilnya false dan app tetap jalan.
export function initRateLimit(timeoutMs = 3000) {
  const redis = getRedis();
  if (redis.status === 'ready') return Promise.resolve(true);

  return new Promise((resolve) => {
    const finish = (ok) => {
      clearTimeout(timer);
      redis.off('ready', onReady);
      resolve(ok);
    };
    const onReady = () => finish(true);
    const timer = setTimeout(() => finish(false), timeoutMs);
    redis.once('ready', onReady);
  });
}

export async function closeRateLimit() {
  if (!client) return;
  const c = client;
  client = null;
  try {
    await c.quit();
  } catch {
    c.disconnect();
  }
}
