// utils/EmailTemplates.js
// Template email Sipedi Tapak Suci. Semua gaya ditulis inline dan memakai tabel, karena klien email
// (Gmail, Outlook, Apple Mail) tidak mendukung CSS modern dan sering membuang <style>.

const LOGO_URL = "https://res.cloudinary.com/dzdhs3n3g/image/upload/v1796537773/icon-rounded_rdzgy5.png"

const FONT = "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif"
const MONO = "'SFMono-Regular', Consolas, 'Liberation Mono', Menlo, 'Courier New', monospace"

// Nama user berasal dari input pengguna: WAJIB di-escape supaya tidak bisa menyisipkan HTML ke email
const escapeHtml = (value) =>
    String(value ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;")

// Kerangka bersama: header gelap berlogo, kartu putih, dan footer
const layout = ({ title, preheader, content }) => `<!DOCTYPE html>
<html lang="id">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light">
<meta name="supported-color-schemes" content="light">
<title>${escapeHtml(title)}</title>
</head>
<body style="margin:0;padding:0;background-color:#eef2fb;">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;mso-hide:all;">${escapeHtml(preheader)}&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#eef2fb;">
  <tr>
    <td align="center" style="padding:32px 16px;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:520px;">
        <tr>
          <td style="background-color:#0a0a0a;background-image:linear-gradient(135deg,#2a2a2a,#000000);border-radius:24px 24px 0 0;padding:28px 32px;">
            <table role="presentation" cellpadding="0" cellspacing="0" border="0">
              <tr>
                <td style="padding-right:12px;vertical-align:middle;">
                  <img src="${LOGO_URL}" width="40" height="40" alt="" style="display:block;border:0;outline:none;text-decoration:none;">
                </td>
                <td style="vertical-align:middle;font-family:${FONT};font-size:24px;line-height:32px;font-weight:600;color:#ffffff;">Sipedi Tapak Suci</td>
              </tr>
            </table>
          </td>
        </tr>
        <tr>
          <td style="background-color:#ffffff;border-radius:0 0 24px 24px;padding:32px;font-family:${FONT};color:#0f172a;">
${content}
          </td>
        </tr>
        <tr>
          <td align="center" style="padding:20px 8px 0;font-family:${FONT};font-size:12px;line-height:18px;color:#94a3b8;">
            Anda menerima email ini karena alamat ini digunakan di Sipedi Tapak Suci.<br>
            &copy; ${new Date().getFullYear()} Sipedi Tapak Suci. Hak cipta dilindungi.
          </td>
        </tr>
      </table>
    </td>
  </tr>
</table>
</body>
</html>`

const note = (text) =>
    `<p style="margin:24px 0 0;padding-top:20px;border-top:1px solid #e2e8f0;font-size:13px;line-height:20px;color:#94a3b8;">${text}</p>`

/**
 * Email kode OTP (login dan register)
 * @param {{ code: string, name?: string, purpose?: "login" | "register", platform?: "app" | "admin", expiresInMinutes?: number }} options
 */
export const otpEmail = ({ code, name, purpose = "login", platform = "app", expiresInMinutes = 3 }) => {
    const isRegister = purpose === "register"
    const target = platform === "admin" ? "panel admin Sipedi Tapak Suci" : "aplikasi Sipedi Tapak Suci"

    const subject = isRegister ? "Verifikasi akun Sipedi Tapak Suci Anda" : "Kode masuk Sipedi Tapak Suci Anda"
    const heading = isRegister ? "Verifikasi email Anda" : "Kode masuk Anda"
    const intro = isRegister
        ? "Selamat datang di Sipedi Tapak Suci! Masukkan kode di bawah ini untuk memverifikasi email Anda dan menyelesaikan pembuatan akun."
        : `Gunakan kode di bawah ini untuk menyelesaikan proses masuk ke ${target}.`
    const greeting = name ? `Halo ${escapeHtml(name)},` : "Halo,"

    const content = `
            <p style="margin:0 0 8px;font-size:14px;line-height:22px;color:#64748b;">${greeting}</p>
            <h1 style="margin:0 0 12px;font-size:24px;line-height:32px;font-weight:700;color:#0f172a;">${heading}</h1>
            <p style="margin:0 0 24px;font-size:15px;line-height:24px;color:#475569;">${intro}</p>
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
              <tr>
                <td align="center" style="background-color:#f1f5f9;border-radius:16px;padding:22px 12px;">
                  <div style="padding-left:10px;font-family:${MONO};font-size:36px;line-height:44px;font-weight:700;letter-spacing:10px;color:#0a0a0a;">${escapeHtml(code)}</div>
                </td>
              </tr>
            </table>
            <p style="margin:20px 0 0;font-size:14px;line-height:22px;color:#475569;">Kode ini kedaluwarsa dalam <strong style="color:#0f172a;">${expiresInMinutes} menit</strong>.</p>
            ${note("Jika Anda tidak meminta kode ini, abaikan saja email ini. Jangan pernah membagikan kode ini kepada siapa pun &mdash; tim Sipedi Tapak Suci tidak akan pernah memintanya.")}`

    const text = [
        name ? `Halo ${name},` : "Halo,",
        "",
        intro,
        "",
        `Kode Anda: ${code}`,
        `Kode kedaluwarsa dalam ${expiresInMinutes} menit.`,
        "",
        "Jika Anda tidak meminta kode ini, abaikan saja email ini.",
        "Jangan pernah membagikan kode ini kepada siapa pun. Tim Sipedi Tapak Suci tidak akan pernah memintanya.",
    ].join("\n")

    return {
        subject,
        text,
        html: layout({ title: subject, preheader: `Kode Sipedi Tapak Suci Anda adalah ${code}. Kode kedaluwarsa dalam ${expiresInMinutes} menit.`, content }),
    }
}

/**
 * Email link reset password
 * @param {{ name?: string, resetUrl: string, expiresInMinutes?: number }} options
 */
export const resetPasswordEmailUser = ({ name, resetUrl, expiresInMinutes = 15 }) => {
    const subject = "Atur ulang kata sandi Sipedi Tapak Suci Anda"
    const greeting = name ? `Halo ${escapeHtml(name)},` : "Halo,"
    const safeUrl = escapeHtml(resetUrl)

    const content = `
            <p style="margin:0 0 8px;font-size:14px;line-height:22px;color:#64748b;">${greeting}</p>
            <h1 style="margin:0 0 12px;font-size:24px;line-height:32px;font-weight:700;color:#0f172a;">Atur ulang kata sandi Anda</h1>
            <p style="margin:0 0 28px;font-size:15px;line-height:24px;color:#475569;">Kami menerima permintaan untuk mengatur ulang kata sandi akun Sipedi Tapak Suci Anda. Klik tombol di bawah ini untuk membuat kata sandi baru.</p>
            <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:0 auto;">
              <tr>
                <td align="center" bgcolor="#0a0a0a" style="border-radius:999px;">
                  <a href="${safeUrl}" target="_blank" style="display:inline-block;padding:14px 36px;font-family:${FONT};font-size:15px;line-height:20px;font-weight:600;color:#ffffff;text-decoration:none;border-radius:999px;">Atur ulang kata sandi</a>
                </td>
              </tr>
            </table>
            <p style="margin:28px 0 0;font-size:14px;line-height:22px;color:#475569;">Tautan ini kedaluwarsa dalam <strong style="color:#0f172a;">${expiresInMinutes} menit</strong> dan hanya dapat digunakan satu kali.</p>
            <p style="margin:16px 0 0;font-size:13px;line-height:20px;color:#94a3b8;">Tombol tidak berfungsi? Salin dan tempel tautan ini ke browser Anda:<br><a href="${safeUrl}" target="_blank" style="color:#0b75e8;word-break:break-all;">${safeUrl}</a></p>
            ${note("Jika Anda tidak meminta pengaturan ulang kata sandi, abaikan saja email ini. Kata sandi Anda tidak akan berubah.")}`

    const text = [
        name ? `Halo ${name},` : "Halo,",
        "",
        "Kami menerima permintaan untuk mengatur ulang kata sandi akun Sipedi Tapak Suci Anda.",
        "Buka tautan ini untuk membuat kata sandi baru:",
        "",
        resetUrl,
        "",
        `Tautan kedaluwarsa dalam ${expiresInMinutes} menit dan hanya dapat digunakan satu kali.`,
        "Jika Anda tidak meminta pengaturan ulang kata sandi, abaikan saja email ini. Kata sandi Anda tidak akan berubah.",
    ].join("\n")

    return {
        subject,
        text,
        html: layout({ title: subject, preheader: `Gunakan tautan ini untuk mengatur ulang kata sandi Anda. Tautan kedaluwarsa dalam ${expiresInMinutes} menit.`, content }),
    }
}

export const resetPasswordEmailAdmin = ({ name, resetUrl, expiresInMinutes = 15 }) => {
    const subject = "Atur ulang kata sandi Sipedi Tapak Suci Anda"
    const greeting = name ? `Halo ${escapeHtml(name)},` : "Halo,"
    const safeUrl = escapeHtml(resetUrl)

    const content = `
            <p style="margin:0 0 8px;font-size:14px;line-height:22px;color:#64748b;">${greeting}</p>
            <h1 style="margin:0 0 12px;font-size:24px;line-height:32px;font-weight:700;color:#0f172a;">Atur ulang kata sandi Anda</h1>
            <p style="margin:0 0 28px;font-size:15px;line-height:24px;color:#475569;">Kami menerima permintaan untuk mengatur ulang kata sandi akun Sipedi Tapak Suci Anda. Klik tombol di bawah ini untuk membuat kata sandi baru.</p>
            <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:0 auto;">
              <tr>
                <td align="center" bgcolor="#0a0a0a" style="border-radius:999px;">
                  <a href="${safeUrl}" target="_blank" style="display:inline-block;padding:14px 36px;font-family:${FONT};font-size:15px;line-height:20px;font-weight:600;color:#ffffff;text-decoration:none;border-radius:999px;">Atur ulang kata sandi</a>
                </td>
              </tr>
            </table>
            <p style="margin:28px 0 0;font-size:14px;line-height:22px;color:#475569;">Tautan ini kedaluwarsa dalam <strong style="color:#0f172a;">${expiresInMinutes} menit</strong> dan hanya dapat digunakan satu kali.</p>
            <p style="margin:16px 0 0;font-size:13px;line-height:20px;color:#94a3b8;">Tombol tidak berfungsi? Salin dan tempel tautan ini ke browser Anda:<br><a href="${safeUrl}" target="_blank" style="color:#0b75e8;word-break:break-all;">${safeUrl}</a></p>
            ${note("Jika Anda tidak meminta pengaturan ulang kata sandi, abaikan saja email ini. Kata sandi Anda tidak akan berubah.")}`

    const text = [
        name ? `Halo ${name},` : "Halo,",
        "",
        "Kami menerima permintaan untuk mengatur ulang kata sandi akun Sipedi Tapak Suci Anda.",
        "Buka tautan ini untuk membuat kata sandi baru:",
        "",
        resetUrl,
        "",
        `Tautan kedaluwarsa dalam ${expiresInMinutes} menit dan hanya dapat digunakan satu kali.`,
        "Jika Anda tidak meminta pengaturan ulang kata sandi, abaikan saja email ini. Kata sandi Anda tidak akan berubah.",
    ].join("\n")

    return {
        subject,
        text,
        html: layout({ title: subject, preheader: `Gunakan tautan ini untuk mengatur ulang kata sandi Anda. Tautan kedaluwarsa dalam ${expiresInMinutes} menit.`, content }),
    }
}

/**
 * Email OTP konfirmasi ganti email (dikirim ke email BARU)
 * @param {{ code: string, name?: string, newEmail: string, platform?: "app" | "admin", expiresInMinutes?: number }} options
 */
export const changeEmailOtpEmail = ({ code, name, newEmail, platform = "app", expiresInMinutes = 3 }) => {
    const target = platform === "admin" ? "akun admin Sipedi Tapak Suci Anda" : "akun Sipedi Tapak Suci Anda"
    const subject = "Konfirmasi email baru Sipedi Tapak Suci Anda"
    const greeting = name ? `Halo ${escapeHtml(name)},` : "Halo,"
    const intro = `Gunakan kode di bawah ini untuk mengonfirmasi bahwa ${escapeHtml(newEmail)} adalah alamat email baru untuk ${target}.`

    const content = `
            <p style="margin:0 0 8px;font-size:14px;line-height:22px;color:#64748b;">${greeting}</p>
            <h1 style="margin:0 0 12px;font-size:24px;line-height:32px;font-weight:700;color:#0f172a;">Konfirmasi email baru Anda</h1>
            <p style="margin:0 0 24px;font-size:15px;line-height:24px;color:#475569;">${intro}</p>
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
              <tr>
                <td align="center" style="background-color:#f1f5f9;border-radius:16px;padding:22px 12px;">
                  <div style="padding-left:10px;font-family:${MONO};font-size:36px;line-height:44px;font-weight:700;letter-spacing:10px;color:#0a0a0a;">${escapeHtml(code)}</div>
                </td>
              </tr>
            </table>
            <p style="margin:20px 0 0;font-size:14px;line-height:22px;color:#475569;">Kode ini kedaluwarsa dalam <strong style="color:#0f172a;">${expiresInMinutes} menit</strong>.</p>
            ${note("Jika Anda tidak meminta perubahan ini, abaikan saja email ini. Alamat email Anda tidak akan berubah. Jangan pernah membagikan kode ini kepada siapa pun.")}`

    const text = [
        name ? `Halo ${name},` : "Halo,",
        "",
        `Gunakan kode di bawah ini untuk mengonfirmasi bahwa ${newEmail} adalah alamat email baru untuk ${target}.`,
        "",
        `Kode Anda: ${code}`,
        `Kode kedaluwarsa dalam ${expiresInMinutes} menit.`,
        "",
        "Jika Anda tidak meminta perubahan ini, abaikan saja email ini. Alamat email Anda tidak akan berubah.",
        "Jangan pernah membagikan kode ini kepada siapa pun.",
    ].join("\n")

    return {
        subject,
        text,
        html: layout({ title: subject, preheader: `Kode Sipedi Tapak Suci Anda adalah ${code}. Kode kedaluwarsa dalam ${expiresInMinutes} menit.`, content }),
    }
}

/**
 * Pemberitahuan ke email LAMA setelah email diganti
 * @param {{ name?: string, newEmail: string }} options
 */
export const emailChangedNoticeEmail = ({ name, newEmail }) => {
    const subject = "Email Sipedi Tapak Suci Anda telah diubah"
    const greeting = name ? `Halo ${escapeHtml(name)},` : "Halo,"

    const content = `
            <p style="margin:0 0 8px;font-size:14px;line-height:22px;color:#64748b;">${greeting}</p>
            <h1 style="margin:0 0 12px;font-size:24px;line-height:32px;font-weight:700;color:#0f172a;">Email Anda telah diubah</h1>
            <p style="margin:0;font-size:15px;line-height:24px;color:#475569;">Alamat email untuk akun Sipedi Tapak Suci Anda telah diubah menjadi <strong style="color:#0f172a;">${escapeHtml(newEmail)}</strong>. Anda telah dikeluarkan dari semua perangkat, jadi silakan masuk kembali dengan alamat email yang baru.</p>
            ${note("Jika ini bukan Anda, segera hubungi dukungan Sipedi Tapak Suci.")}`

    const text = [
        name ? `Halo ${name},` : "Halo,",
        "",
        `Alamat email untuk akun Sipedi Tapak Suci Anda telah diubah menjadi ${newEmail}.`,
        "Anda telah dikeluarkan dari semua perangkat, jadi silakan masuk kembali dengan alamat email yang baru.",
        "",
        "Jika ini bukan Anda, segera hubungi dukungan Sipedi Tapak Suci.",
    ].join("\n")

    return {
        subject,
        text,
        html: layout({ title: subject, preheader: "Alamat email pada akun Sipedi Tapak Suci Anda telah diubah.", content }),
    }
}