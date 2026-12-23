import "dotenv/config"
import { initializeApp, cert, getApps } from "firebase-admin/app"
import { getMessaging } from "firebase-admin/messaging"

// Service account disimpan sebagai base64 di .env, jadi tidak ada file rahasia di repo:
//   base64 -w0 serviceAccountKey.json   (Linux)
const encoded = process.env.FIREBASE_SERVICE_ACCOUNT_BASE64

let messaging = null

if (encoded) {
    try {
        const serviceAccount = JSON.parse(Buffer.from(encoded, "base64").toString("utf8"))

        const app = getApps().length
            ? getApps()[0]
            : initializeApp({ credential: cert(serviceAccount) })

        messaging = getMessaging(app)
    } catch (err) {
        console.error("[firebase] Gagal inisialisasi, push dimatikan:", err.message)
    }
} else {
    console.warn("[firebase] FIREBASE_SERVICE_ACCOUNT_BASE64 belum diisi: push dimatikan, notifikasi tetap masuk ke daftar di aplikasi.")
}

export default messaging