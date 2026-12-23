import { useSyncExternalStore } from "react"
import { NotificationRepository } from "@/repository/user/NotificationRepository"

// Penyimpanan kecil untuk jumlah notifikasi belum dibaca, dipakai bersama oleh
// beranda (badge lonceng), daftar notifikasi, dan penerima push. Tanpa perubahan di Redux store.
const notificationRepository = new NotificationRepository()

let unreadCount = 0
const listeners = new Set<() => void>()

export const setUnreadCount = (count: number) => {
    const next = Math.max(count, 0)
    if (next === unreadCount) return
    unreadCount = next
    listeners.forEach((listener) => listener())
}

// Ambil angka terbaru dari server. Gagal diam-diam: badge hanya pelengkap.
export const refreshUnreadCount = async () => {
    try {
        const response = await notificationRepository.GetUnreadCount()
        if (response?.status === 200) setUnreadCount(response.data.unread_count)
    } catch (error) {
        console.log("Error while refreshing unread count :", error)
    }
}

const subscribe = (listener: () => void) => {
    listeners.add(listener)
    return () => { listeners.delete(listener) }
}

export const useUnreadCount = () => useSyncExternalStore(subscribe, () => unreadCount)