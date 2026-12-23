"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { AlarmClock, Award, Bell, Calendar, Flame, Timer, Trophy, Users } from "lucide-react";
import { Phone, ScreenLoader, StackHeader, useRequireAuth } from "@/components/chrome";
import { formatRelativeTime } from "@/lib/format";
import { notificationRepository } from "@/lib/repositories";
import { t } from "@/lib/strings";
import { setUnreadCount, useUnreadCount } from "@/lib/unread";

const ICONS: Record<string, typeof Bell> = {
  first_workout: Trophy,
  session_milestone: Award,
  streak: Flame,
  unfinished_training: Timer,
  streak_at_risk: AlarmClock,
  class_assigned: Users,
  program_assigned: Calendar,
  program_self_enrolled: Calendar,
  training_reminder_day_before: Bell,
  training_reminder_1h: AlarmClock,
};
const HIGHLIGHT = new Set(["first_workout", "session_milestone", "streak", "class_assigned", "program_assigned", "program_self_enrolled"]);

function parseParams(raw: unknown) {
  if (!raw) return {};
  if (typeof raw === "string") {
    try { return JSON.parse(raw); } catch { return {}; }
  }
  return raw as Record<string, string>;
}

export default function NotificationsPage() {
  const ready = useRequireAuth();
  const router = useRouter();
  const unread = useUnreadCount();
  const [items, setItems] = useState<any[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState(false);
  const requestId = useRef(0);
  const sentinel = useRef<HTMLDivElement>(null);

  const load = useCallback(async (pageNumber: number, mode: "initial" | "more") => {
    const id = ++requestId.current;
    if (mode === "more") setLoadingMore(true);
    try {
      const response = await notificationRepository.GetNotifications(pageNumber, 20, "id");
      if (id !== requestId.current || response?.status !== 200) return;
      setItems((prev) =>
        pageNumber === 1
          ? response.data
          : [...prev, ...response.data.filter((item: { id: string }) => !prev.some((row) => row.id === item.id))]
      );
      setPage(pageNumber);
      setTotalPages(response.pagination.totalPages);
      setUnreadCount(response.unread_count);
      setError(false);
    } catch {
      if (id === requestId.current && mode !== "more") setError(true);
    } finally {
      if (id === requestId.current) {
        setLoading(false);
        setLoadingMore(false);
      }
    }
  }, []);

  useEffect(() => {
    if (ready) load(1, "initial");
  }, [ready, load]);

  useEffect(() => {
    const node = sentinel.current;
    if (!node) return;
    const observer = new IntersectionObserver((entries) => {
      if (entries[0]?.isIntersecting && !loading && !loadingMore && page < totalPages) load(page + 1, "more");
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, [loading, loadingMore, page, totalPages, load]);

  const openItem = (item: any) => {
    if (!item.is_read) {
      setItems((prev) => prev.map((row) => (row.id === item.id ? { ...row, is_read: true } : row)));
      setUnreadCount(unread - 1);
      notificationRepository.MarkAsRead(item.id).catch(() => load(1, "initial"));
    }
    const params = parseParams(item.params);
    if (item.route === "program-list" && params?.program_id) {
      router.push(`/programs/${params.program_id}`);
      return;
    }
    if (item.route === "unfinished-training") router.push("/unfinished");
    else if (item.route === "tapaksuci" || item.route === "strikely") router.push("/home");
    else if (item.route === "program-list") router.push("/programs");
  };

  const markAll = async () => {
    setItems((prev) => prev.map((row) => ({ ...row, is_read: true })));
    setUnreadCount(0);
    try {
      await notificationRepository.MarkAllAsRead();
    } catch {
      load(1, "initial");
    }
  };

  return (
    <Phone pad={false}>
      <StackHeader title={t("header.notifications")} />
      {!ready || loading ? (
        <ScreenLoader />
      ) : error && items.length === 0 ? (
        <div className="flex flex-col items-center gap-3 px-6 py-24 text-center">
          <p className="text-neutral-300">{t("notif.error")}</p>
          <button onClick={() => { setLoading(true); setError(false); load(1, "initial"); }} className="rounded-full bg-white px-6 py-3 font-bold text-black">
            {t("notif.retry")}
          </button>
        </div>
      ) : (
        <div className="flex flex-col gap-2.5 px-3 pb-10">
          {items.length > 0 ? (
            <div className="mb-1 flex items-center justify-between">
              <p className="text-sm text-neutral-400">{t("notif.unread", { count: unread })}</p>
              {unread > 0 ? (
                <button onClick={() => void markAll()} className="text-sm font-medium">{t("notif.mark_all")}</button>
              ) : null}
            </div>
          ) : (
            <div className="px-4 py-16 text-center">
              <p className="text-lg font-bold">{t("notif.empty_title")}</p>
              <p className="mt-2 text-sm text-neutral-400">{t("notif.empty_message")}</p>
            </div>
          )}
          {items.map((item) => {
            const Icon = ICONS[item.type] ?? Bell;
            const highlighted = HIGHLIGHT.has(item.type);
            return (
              <button
                key={item.id}
                onClick={() => openItem(item)}
                className={`flex gap-3 rounded-[18px] p-3.5 text-left ${item.is_read ? "bg-neutral-900" : "bg-[#0f1a2e]"}`}
              >
                <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-[14px] ${highlighted ? "bg-blue-100 text-blue-600" : "bg-neutral-800"}`}>
                  <Icon size={18} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-2">
                    <span className={`truncate ${item.is_read ? "font-medium" : "font-bold"}`}>{item.title}</span>
                    {!item.is_read ? <span className="h-2 w-2 shrink-0 rounded-full bg-blue-600" /> : null}
                  </span>
                  <span className="mt-0.5 block text-sm text-neutral-300">{item.body}</span>
                  <span className="mt-1 block text-xs text-neutral-400">{formatRelativeTime(item.createdAt)}</span>
                </span>
              </button>
            );
          })}
          <div ref={sentinel} className="h-6" />
          {loadingMore ? <div className="mx-auto h-6 w-6 animate-spin rounded-full border-2 border-white/20 border-t-white" /> : null}
        </div>
      )}
    </Phone>
  );
}
