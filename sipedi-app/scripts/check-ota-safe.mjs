// Pengaman sebelum `eas update`: memastikan bagian native project TIDAK berubah sejak build terakhir.
// Update OTA hanya membawa JavaScript dan aset. Kalau native berubah (library native baru, izin,
// plugin app.json) lalu di-publish sebagai OTA, aplikasi lama bisa crash saat dibuka.
//
//   node scripts/check-ota-safe.mjs --save    jalankan SETELAH membuat build native baru (APK/AAB), lalu commit file hasilnya
//   node scripts/check-ota-safe.mjs           jalankan sebelum publish OTA; gagal (exit 1) kalau native sudah berubah
import fs from "node:fs"
import { createProjectHashAsync } from "@expo/fingerprint"

const variant = process.env.APP_VARIANT
if (!variant) { console.error("Isi APP_VARIANT di perintah ini."); process.exit(1) }
const FILE = `.native-fingerprint.${variant}`
const current = await createProjectHashAsync(process.cwd())

if (process.argv.includes("--save")) {
    fs.writeFileSync(FILE, current + "\n")
    console.log(`Fingerprint native disimpan di ${FILE}: ${current}`)
    process.exit(0)
}

if (!fs.existsSync(FILE)) {
    console.error(`${FILE} belum ada. Jalankan "node scripts/check-ota-safe.mjs --save" setelah build native terakhir.`)
    process.exit(1)
}

const saved = fs.readFileSync(FILE, "utf8").trim()
if (saved !== current) {
    console.error("Bagian native berubah sejak build terakhir, jadi JANGAN publish sebagai OTA.")
    console.error("Buat build baru, naikkan \"version\" di app.json, lalu jalankan --save.")
    process.exit(1)
}

console.log("Aman untuk OTA: tidak ada perubahan native sejak build terakhir.")
