import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useAppSelector } from "@/hooks/useAppDispatch";

import { NotificationRepository } from "@/repository/NotificationRepository";
import type { AdminNotification } from "@/repository/NotificationRepository";

const PAGE_SIZE = 15;
const POLL_MS = 30_000; // interval cek notifikasi baru

export const notificationKeys = {
  all: ["admin-notifications"] as const,
  list: () => [...notificationKeys.all, "list"] as const,
  unread: () => [...notificationKeys.all, "unread-count"] as const,
};

// Backend mengirim `route` tanpa "/" (mis. "dashboard"). Sesuaikan dengan path router kamu.
const ROUTE_OVERRIDES: Record<string, string> = {
  dashboard: "/",
  trainings: "/daftar-latihan",
  users: "/daftar-pengguna",
  classes: "/daftar-kelas",
  programs: "/jurnal-kepelatihan",
};

export const notificationPath = (route: string) =>
  ROUTE_OVERRIDES[route] ?? (route.startsWith("/") ? route : `/${route}`);

/* ---------- Query ---------- */

export const useAdminUnreadCount = () => {
  const adminId = useAppSelector((state) => state.auth.user?.id);

  return useQuery({
    queryKey: [...notificationKeys.unread(), adminId],
    queryFn: () => NotificationRepository.getUnreadCount(),
    enabled: !!adminId,
    refetchInterval: POLL_MS, // berhenti otomatis saat tab di background
  });
};

// `enabled` diisi true hanya saat panel terbuka, supaya daftar tidak diambil sia-sia
export const useAdminNotifications = (enabled: boolean) => {
  const adminId = useAppSelector((state) => state.auth.user?.id);

  return useInfiniteQuery({
    queryKey: [...notificationKeys.list(), adminId],
    queryFn: ({ pageParam }) => NotificationRepository.getAll({ page: pageParam, limit: PAGE_SIZE }),
    initialPageParam: 1,
    getNextPageParam: (last) =>
      last.pagination.page < last.pagination.totalPages ? last.pagination.page + 1 : undefined,
    enabled: !!adminId && enabled,
  });
};

/* ---------- Mutation ---------- */

export const useMarkNotificationRead = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => NotificationRepository.markAsRead(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: notificationKeys.all }),
  });
};

export const useMarkAllNotificationsRead = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => NotificationRepository.markAllAsRead(),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: notificationKeys.all }),
  });
};

/* ---------- Notifikasi browser (Web Notifications API) ---------- */

export type DesktopPermission = NotificationPermission | "unsupported";

/**
 * Menampilkan notifikasi browser saat jumlah unread naik.
 * Izin harus diminta lewat klik pengguna (requestPermission), bukan otomatis saat halaman dibuka.
 */
export function useDesktopAlerts(unreadCount: number | undefined) {
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  const [permission, setPermission] = useState<DesktopPermission>(() =>
    typeof Notification === "undefined" ? "unsupported" : Notification.permission
  );

  const previousCount = useRef<number | null>(null);
  const knownIds = useRef<Set<string>>(new Set()); // id yang sudah pernah dilihat, agar tidak muncul dua kali

  const requestPermission = useCallback(async () => {
    if (typeof Notification === "undefined") return;
    setPermission(await Notification.requestPermission());
  }, []);

  useEffect(() => {
    if (unreadCount === undefined) return;

    const previous = previousCount.current;
    previousCount.current = unreadCount;

    // Hanya bereaksi pada load pertama (untuk mencatat id lama) dan saat unread bertambah
    if (previous !== null && unreadCount <= previous) return;
    const isFirstLoad = previous === null;

    if (!isFirstLoad) queryClient.invalidateQueries({ queryKey: notificationKeys.list() });

    const show = (n: AdminNotification) => {
      try {
        const popup = new Notification(n.title, { body: n.body, tag: n.id });
        popup.onclick = () => {
          window.focus();
          popup.close();
          navigate(notificationPath(n.route));
        };
      } catch {
        // Beberapa browser mobile tidak mengizinkan konstruktor Notification langsung
      }
    };

    NotificationRepository.getAll({ page: 1, limit: 10 })
      .then(({ data }) => {
        const fresh = data.filter((n) => !knownIds.current.has(n.id));
        data.forEach((n) => knownIds.current.add(n.id));
        if (isFirstLoad || permission !== "granted") return;
        fresh.filter((n) => !n.is_read).slice(0, 3).forEach(show);
      })
      .catch(() => {});
  }, [unreadCount, permission, queryClient, navigate]);

  return { permission, requestPermission };
}