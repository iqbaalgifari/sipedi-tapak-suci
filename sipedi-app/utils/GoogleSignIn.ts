import {
    GoogleSignin,
    isSuccessResponse,
    isErrorWithCode,
    statusCodes,
} from "@react-native-google-signin/google-signin"

// webClientId = Client ID bertipe "Web application" dari Google Cloud Console.
// Wajib diisi (juga di Android) supaya Google mengeluarkan ID token.
GoogleSignin.configure({
    webClientId: process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID,
    iosClientId: process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID,
})

/**
 * Menampilkan pemilih akun Google dan mengembalikan ID token.
 * - return string  -> sukses
 * - return null    -> user menutup/membatalkan popup (bukan error)
 * - throw Error    -> gagal (Play Services tidak ada, konfigurasi salah, dll.)
 */
export async function signInWithGoogle(): Promise<string | null> {
    try {
        await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true })

        // Bersihkan sesi lama supaya pemilih akun selalu muncul
        // (kalau tidak, user langsung masuk dengan akun yang terakhir dipakai)
        try {
            await GoogleSignin.signOut()
        } catch {}

        const response = await GoogleSignin.signIn()

        if (!isSuccessResponse(response)) {
            return null // dibatalkan
        }

        const idToken = response.data.idToken
        if (!idToken) {
            throw new Error("Google tidak mengembalikan ID token. Periksa webClientId.")
        }

        return idToken
    } catch (error: unknown) {
        if (isErrorWithCode(error)) {
            switch (error.code) {
                case statusCodes.SIGN_IN_CANCELLED:
                    return null
                case statusCodes.IN_PROGRESS:
                    throw new Error("Proses login Google sedang berjalan.")
                case statusCodes.PLAY_SERVICES_NOT_AVAILABLE:
                    throw new Error("Google Play Services tidak tersedia di perangkat ini.")
            }
        }
        throw error
    }
}