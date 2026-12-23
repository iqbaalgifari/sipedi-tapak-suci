import axios from "axios"
import api from "@/api/api";

type PreferencesInput = { achievements?: boolean; reminders?: boolean }

export class NotificationRepository {

    // Penanganan error satu tempat, mengikuti pola UserRepository:
    // lempar pesan dari backend, atau pesan umum kalau tidak ada respons (mis. jaringan putus)
    private fail(context: string, error: unknown): never {
        if (axios.isAxiosError(error)) {
            console.error(`Error while ${context} :`, error.response?.data?.message || error.message);
            throw error.response?.data?.message || "Gagal menghubungi server."
        }
        console.error("An unexpected error while hitting the api", error);
        throw "Terjadi kesalahan saat menghubungi server.";
    }

    // Daftarkan token FCM perangkat ini
    async RegisterDeviceToken(token: string, platform: "android" | "ios", language: string = "id-ID"): Promise<any> {

        try {

            const response = await api.post(`api/notifications/device-token`, { token, platform, language })

            if (response.status === 200) {
                return response.data
            } else {
                return []
            }

        } catch (error: unknown) {
            return this.fail("registering device token", error)
        }
    }

    // Hapus token perangkat ini (dipanggil sebelum logout)
    async RemoveDeviceToken(token: string): Promise<any> {

        try {

            // Body untuk DELETE di axios dikirim lewat `data`
            const response = await api.delete(`api/notifications/device-token`, { data: { token } })

            if (response.status === 200) {
                return response.data
            } else {
                return []
            }

        } catch (error: unknown) {
            return this.fail("removing device token", error)
        }
    }

    // Daftar notifikasi (paginasi). Teks sudah disusun server sesuai `lang`.
    async GetNotifications(page: number = 1, limit: number = 20, lang?: string): Promise<any> {

        try {

            const response = await api.get(`api/notifications`, { params: { page, limit, lang } })

            if (response.status === 200) {
                return response.data
            } else {
                return []
            }

        } catch (error: unknown) {
            return this.fail("getting notifications", error)
        }
    }

    // Jumlah notifikasi belum dibaca (badge lonceng)
    async GetUnreadCount(): Promise<any> {

        try {

            const response = await api.get(`api/notifications/unread-count`)

            if (response.status === 200) {
                return response.data
            } else {
                return []
            }

        } catch (error: unknown) {
            return this.fail("getting unread count", error)
        }
    }

    // Tandai satu notifikasi sudah dibaca
    async MarkAsRead(notificationId: string): Promise<any> {

        try {

            const response = await api.put(`api/notifications/${notificationId}/read`, {})

            if (response.status === 200) {
                return response.data
            } else {
                return []
            }

        } catch (error: unknown) {
            return this.fail("marking notification as read", error)
        }
    }

    // Tandai semua notifikasi sudah dibaca
    async MarkAllAsRead(): Promise<any> {

        try {

            const response = await api.put(`api/notifications/read-all`, {})

            if (response.status === 200) {
                return response.data
            } else {
                return []
            }

        } catch (error: unknown) {
            return this.fail("marking all notifications as read", error)
        }
    }

    // Preferensi notifikasi (pencapaian, pengingat)
    async GetPreferences(): Promise<any> {

        try {

            const response = await api.get(`api/notifications/preferences`)

            if (response.status === 200) {
                return response.data
            } else {
                return []
            }

        } catch (error: unknown) {
            return this.fail("getting notification preferences", error)
        }
    }

    async UpdatePreferences(preferences: PreferencesInput): Promise<any> {

        try {

            const response = await api.put(`api/notifications/preferences`, preferences)

            if (response.status === 200) {
                return response.data
            } else {
                return []
            }

        } catch (error: unknown) {
            return this.fail("updating notification preferences", error)
        }
    }

}