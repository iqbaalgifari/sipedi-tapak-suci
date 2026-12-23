// Titik masuk. Nama export sama dengan nama policy di RATE_LIMITING.md.
import { limiter } from './limiter.js';
import {
  globalIpGuard,
  loginGuard,
  otpSendGuard,
  otpVerifyGuard,
} from './guards.js';
import { wrap } from './utils.js';

// ---- Dipasang paling depan di app ----
export const GLOBAL_IP = wrap(globalIpGuard);

// ---- Auth ----
export const LOGIN = wrap(loginGuard);
export const OTP_SEND = wrap(otpSendGuard());
export const OTP_SEND_CHANGE_EMAIL = wrap(otpSendGuard({ scope: 'change-email', perUser: true })); // setelah VerifyAccessToken
export const OTP_VERIFY = wrap(otpVerifyGuard({ scope: 'auth' }));
export const OTP_VERIFY_CHANGE_EMAIL = wrap(otpVerifyGuard({ scope: 'change-email' })); // setelah VerifyAccessToken
export const REGISTER = limiter('REGISTER');
export const RESET_PASSWORD = limiter('RESET_PASSWORD');
export const PASSWORD_CHANGE = limiter('PASSWORD_CHANGE'); // setelah VerifyAccessToken
export const ARGON_GUARD = limiter('ARGON_GUARD');
export const REFRESH = limiter('REFRESH');
export const GOOGLE_AUTH = limiter('GOOGLE_AUTH');

// ---- User (semua setelah VerifyAccessToken) ----
export const USER_READ = limiter('USER_READ');
export const USER_WRITE = limiter('USER_WRITE');
export const USER_HEAVY = limiter('USER_HEAVY');
export const TRAINING_TIME = limiter('TRAINING_TIME');
export const UPLOAD_USER = limiter('UPLOAD_USER');

// ---- Publik ----
export const PUBLIC_READ = limiter('PUBLIC_READ');
export const PUBLIC_SEARCH = limiter('PUBLIC_SEARCH');

// ---- Admin (semua setelah VerifyAccessToken + VerifyAdmin) ----
export const ADMIN_READ = limiter('ADMIN_READ');
export const ADMIN_HEAVY = limiter('ADMIN_HEAVY');
export const ADMIN_WRITE = limiter('ADMIN_WRITE');
export const ADMIN_UPLOAD = limiter('ADMIN_UPLOAD');
export const ADMIN_DELETE = limiter('ADMIN_DELETE');

// ---- Dipanggil dari controller ----
export { recordLoginFailure, consumeOtpSend, recordOtpFailure, clearOtpAttempts } from './guards.js';

// ---- Siklus hidup ----
export { initRateLimit, closeRateLimit } from './redis.js';

// ---- Pembatas proses paralel untuk Argon2 ----
export { argonLimit, createLimiter } from './semaphore.js';
