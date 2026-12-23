export const ADMIN_ROLES = ["Admin"]   // sesuai enum di UserModel

export const ACCESS_TOKEN_EXPIRES = "15m"    // umum dipakai: 5-15 menit
export const REFRESH_TOKEN_EXPIRES = "30d"   // 1 bulan
export const REFRESH_COOKIE_MAX_AGE = 30 * 24 * 60 * 60 * 1000

// Opsi dasar cookie. maxAge sengaja tidak di sini, karena clearCookie
// harus memakai opsi yang sama (path, sameSite, secure) saat menghapus.
export const refreshCookieBase = {
    httpOnly: true,                                    // tidak bisa dibaca JavaScript (anti XSS)
    secure: process.env.NODE_ENV === "production",     // hanya lewat HTTPS
    sameSite: process.env.COOKIE_SAME_SITE || "strict",
    path: "/"
}