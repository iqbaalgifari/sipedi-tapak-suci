// Semua nilai dibaca saat dipakai (bukan saat file di-import), jadi urutan
import 'dotenv/config' 

const truthy = (v) => ['1', 'true', 'yes', 'on'].includes(String(v ?? '').trim().toLowerCase());

export const config = {
  get redisUrl() {
    return process.env.REDIS_URL || 'redis://localhost:6379';
  },
  // enforce = blokir sungguhan, log = hanya catat apa yang AKAN diblokir
  get mode() {
    return String(process.env.RATE_LIMIT_MODE || 'enforce').trim().toLowerCase() === 'log' ? 'log' : 'enforce';
  },
  // true hanya jika Express TIDAK bisa diakses langsung dari internet (mis. di belakang Cloudflare Tunnel)
  get behindCloudflare() {
    return truthy(process.env.BEHIND_CLOUDFLARE);
  },
};
