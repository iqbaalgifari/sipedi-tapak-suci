import { useEffect, useRef, useState } from "react"
import { useNavigate } from "react-router-dom"
import { Bell, CheckCheck, Loader2 } from "lucide-react"
import { useTranslation } from "react-i18next"

import {
  notificationPath,
  useAdminNotifications,
  useAdminUnreadCount,
  useDesktopAlerts,
  useMarkAllNotificationsRead,
  useMarkNotificationRead,
} from "@/hooks/useAdminNotifications"
import type { AdminNotification } from "@/repository/NotificationRepository"

const timeAgo = (iso: string, locale: string, justNow: string) => {
  const rtf = new Intl.RelativeTimeFormat(locale, { numeric: "auto" })
  const seconds = (new Date(iso).getTime() - Date.now()) / 1000
  const units: [Intl.RelativeTimeFormatUnit, number][] = [
    ["day", 86_400],
    ["hour", 3_600],
    ["minute", 60],
  ]
  for (const [unit, size] of units) {
    if (Math.abs(seconds) >= size) return rtf.format(Math.round(seconds / size), unit)
  }
  return justNow
}

export default function NotificationBell() {
  const { t, i18n } = useTranslation()
  const locale = i18n.resolvedLanguage === "id" ? "id" : "en"

  const [open, setOpen] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)
  const navigate = useNavigate()

  const { data: unreadCount } = useAdminUnreadCount()
  const unread = unreadCount ?? 0
  const { permission, requestPermission } = useDesktopAlerts(unreadCount)

  const list = useAdminNotifications(open)
  const markRead = useMarkNotificationRead()
  const markAllRead = useMarkAllNotificationsRead()

  const items = list.data?.pages.flatMap((page) => page.data) ?? []

  // Tutup saat klik di luar panel atau tekan Escape
  useEffect(() => {
    if (!open) return
    const onPointerDown = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false)
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false)
    }
    document.addEventListener("pointerdown", onPointerDown)
    document.addEventListener("keydown", onKeyDown)
    return () => {
      document.removeEventListener("pointerdown", onPointerDown)
      document.removeEventListener("keydown", onKeyDown)
    }
  }, [open])

  const openNotification = (n: AdminNotification) => {
    if (!n.is_read) markRead.mutate(n.id)
    setOpen(false)
    navigate(notificationPath(n.route))
  }

  return (
    <div ref={rootRef} className="relative shrink-0">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label={unread > 0 ? t("notifications.ariaUnread", { count: unread }) : t("notifications.title")}
        aria-haspopup="dialog"
        aria-expanded={open}
        className={`admin-navbar-surface relative flex size-11 items-center justify-center rounded-xl shadow-sm transition ${
          open ? "ring-2 ring-brand" : "hover:opacity-90"
        }`}
      >
        <Bell size={18} />
        {unread > 0 && (
          <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-semibold text-white ring-2 ring-white">
            {unread > 99 ? "99+" : unread}
          </span>
        )}
      </button>

      {open && (
        <div
          role="dialog"
          aria-label={t("notifications.title")}
          className="fixed inset-x-4 top-19 z-50 overflow-hidden rounded-2xl bg-white shadow-xl ring-1 ring-slate-200 sm:absolute sm:inset-x-auto sm:right-0 sm:top-full sm:mt-2 sm:w-96"
        >
          <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-4 py-3">
            <div>
              <h2 className="text-sm font-semibold">{t("notifications.title")}</h2>
              <p className="text-xs text-slate-500">
                {unread > 0 ? t("notifications.unread", { count: unread }) : t("notifications.allCaughtUp")}
              </p>
            </div>
            <button
              type="button"
              onClick={() => markAllRead.mutate()}
              disabled={unread === 0 || markAllRead.isPending}
              className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent"
            >
              <CheckCheck size={14} />
              {t("notifications.markAll")}
            </button>
          </div>

          {permission === "default" && (
            <div className="flex items-center justify-between gap-3 bg-slate-50 px-4 py-3">
              <p className="text-xs text-slate-600">{t("notifications.alertPrompt")}</p>
              <button
                type="button"
                onClick={requestPermission}
                className="shrink-0 rounded-lg bg-black px-3 py-1.5 text-xs font-medium text-white transition hover:bg-neutral-800"
              >
                {t("notifications.turnOn")}
              </button>
            </div>
          )}
          {permission === "denied" && (
            <p className="bg-slate-50 px-4 py-3 text-xs text-slate-600">{t("notifications.blocked")}</p>
          )}

          <div className="max-h-105 overflow-y-auto">
            {list.isPending ? (
              <div className="flex items-center justify-center gap-2 px-4 py-10 text-sm text-slate-500">
                <Loader2 size={16} className="animate-spin" />
                {t("notifications.loading")}
              </div>
            ) : list.isError ? (
              <div className="px-4 py-10 text-center text-sm text-slate-600">
                <p>{t("notifications.loadFailed")}</p>
                <button
                  type="button"
                  onClick={() => list.refetch()}
                  className="mt-2 text-xs font-medium text-slate-900 underline underline-offset-2"
                >
                  {t("common.tryAgain")}
                </button>
              </div>
            ) : items.length === 0 ? (
              <div className="px-4 py-10 text-center">
                <p className="text-sm font-medium">{t("notifications.empty")}</p>
                <p className="mt-1 text-xs text-slate-500">{t("notifications.emptyHint")}</p>
              </div>
            ) : (
              <ul className="divide-y divide-slate-100">
                {items.map((n) => (
                  <li key={n.id}>
                    <button
                      type="button"
                      onClick={() => openNotification(n)}
                      className={`flex w-full items-start gap-3 px-4 py-3 text-left transition hover:bg-slate-50 ${
                        n.is_read ? "" : "bg-teal-50/50"
                      }`}
                    >
                      <span
                        aria-hidden
                        className={`mt-1.5 size-2 shrink-0 rounded-full ${n.is_read ? "bg-transparent" : "bg-teal-500"}`}
                      />
                      <span className="min-w-0 flex-1">
                        <span className={`block text-sm ${n.is_read ? "font-medium" : "font-semibold"}`}>{n.title}</span>
                        <span className="mt-0.5 line-clamp-2 block text-xs text-slate-500">{n.body}</span>
                        <span className="mt-1 block text-[11px] text-slate-400">
                          {timeAgo(n.createdAt, locale, t("notifications.justNow"))}
                        </span>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}

            {list.hasNextPage && (
              <div className="border-t border-slate-100 p-2">
                <button
                  type="button"
                  onClick={() => list.fetchNextPage()}
                  disabled={list.isFetchingNextPage}
                  className="flex w-full items-center justify-center gap-2 rounded-lg py-2 text-xs font-medium text-slate-700 transition hover:bg-slate-100 disabled:opacity-60"
                >
                  {list.isFetchingNextPage && <Loader2 size={14} className="animate-spin" />}
                  {t("notifications.older")}
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}