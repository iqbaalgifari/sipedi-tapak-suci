// Pengaman kedua sebelum `eas update`: memastikan alamat API yang akan TERTANAM di bundle benar.
// Nilai EXPO_PUBLIC_* diambil dari mesin yang menjalankan `eas update`, jadi salah alamat di sini berarti
// semua pengguna yang menerima update akan memanggil alamat yang salah.
//
//   EXPO_PUBLIC_API_URL=http://10.0.2.2:4000/ node scripts/check-ota-env.mjs preview
//   EXPO_PUBLIC_API_URL=https://api.strikely.cyou/ node scripts/check-ota-env.mjs production
//
// Variabel harus diisi eksplisit di perintah (bukan dari .env), supaya tidak ada yang terbawa tanpa sengaja.
const channel = process.argv[2]
const url = process.env.EXPO_PUBLIC_API_URL ?? ""

const fail = (message) => {
    console.error(`GAGAL (${channel}): ${message}`)
    process.exit(1)
}

if (!["preview", "production"].includes(channel)) fail('channel harus "preview" atau "production"')
if (!url) fail("EXPO_PUBLIC_API_URL belum diisi di perintah ini")
if (!url.endsWith("/")) fail(`"${url}" harus diakhiri tanda "/"`)

if (channel === "production") {
    if (!url.startsWith("https://")) fail(`production wajib HTTPS, bukan "${url}"`)
    if (/localhost|127\.0\.0\.1|10\.0\.2\.2|192\.168\.|\b10\.\d+\.\d+\.\d+/.test(url)) {
        fail(`"${url}" adalah alamat lokal; production harus memakai domain publik`)
    }
}

const googleId = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID ?? ""
if (!googleId.endsWith(".apps.googleusercontent.com")) {
    fail("EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID belum diisi atau tidak valid")
}

console.log(`OK (${channel}): API = ${url}`)
