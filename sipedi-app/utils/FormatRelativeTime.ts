type Translate = (key: string, options?: Record<string, unknown>) => string

// "Baru saja", "5 menit lalu", "3 jam lalu", "2 hari lalu", lalu tanggal Bahasa Indonesia
export const formatRelativeTime = (iso: string, t: Translate, _lang: string = "id-ID", now: number = Date.now()) => {
    const seconds = Math.max(Math.floor((now - new Date(iso).getTime()) / 1000), 0)
    if (seconds < 60) return t("notifications.just_now")

    const minutes = Math.floor(seconds / 60)
    if (minutes < 60) return t("notifications.minutes_ago", { count: minutes })

    const hours = Math.floor(minutes / 60)
    if (hours < 24) return t("notifications.hours_ago", { count: hours })

    const days = Math.floor(hours / 24)
    if (days < 7) return t("notifications.days_ago", { count: days })

    return new Date(iso).toLocaleDateString("id-ID", {
        day: "numeric",
        month: "short",
        year: "numeric",
    })
}
