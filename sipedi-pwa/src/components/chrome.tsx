"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ReactNode, useEffect, useState } from "react";
import {
  AlarmClock,
  ArrowLeft,
  BarChart3,
  Bell,
  BookOpen,
  Home,
  Settings,
} from "lucide-react";
import { t } from "@/lib/strings";
import { useAppSelector } from "@/store/hooks";

type ToastItem = { id: number; kind: "success" | "error" | "info"; title: string; message: string };
const listeners = new Set<(toast: ToastItem) => void>();

export function showToast(kind: ToastItem["kind"], title: string, message: string) {
  const toast = { id: Date.now(), kind, title, message };
  listeners.forEach((fn) => fn(toast));
}

export function ToastHost() {
  const [items, setItems] = useState<ToastItem[]>([]);
  useEffect(() => {
    const onToast = (toast: ToastItem) => {
      setItems((prev) => [...prev, toast]);
      setTimeout(() => setItems((prev) => prev.filter((item) => item.id !== toast.id)), 3200);
    };
    listeners.add(onToast);
    return () => {
      listeners.delete(onToast);
    };
  }, []);

  return (
    <div className="pointer-events-none fixed inset-x-0 top-4 z-[80] mx-auto flex w-full max-w-[430px] flex-col gap-2 px-4">
      {items.map((item) => (
        <div key={item.id} className="pointer-events-auto rounded-2xl bg-neutral-900 px-4 py-3 shadow-xl ring-1 ring-white/10">
          <p className="text-sm font-semibold text-white">{item.title}</p>
          <p className="text-sm text-neutral-300">{item.message}</p>
        </div>
      ))}
    </div>
  );
}

export function Phone({ children, pad = true }: { children: ReactNode; pad?: boolean }) {
  return (
    <div className="min-h-dvh bg-zinc-950 text-white">
      <div className={`relative mx-auto min-h-dvh w-full max-w-[430px] overflow-x-hidden bg-black ${pad ? "pb-28" : ""}`}>
        {children}
      </div>
    </div>
  );
}

const TABS = [
  { href: "/home", label: t("tapaksuci.training"), icon: Home },
  { href: "/programs", label: t("tapaksuci.program"), icon: BookOpen },
  { href: "/report", label: t("tapaksuci.report"), icon: BarChart3 },
  { href: "/settings", label: t("tapaksuci.settings"), icon: Settings },
];

export function TabBar() {
  const path = usePathname();
  return (
    <nav className="fixed bottom-5 left-1/2 z-40 flex w-[calc(100%-40px)] max-w-[390px] -translate-x-1/2 items-center justify-around rounded-[30px] border border-white/10 bg-neutral-950/80 px-2 py-2 shadow-2xl backdrop-blur-xl">
      {TABS.map((tab) => {
        const active = path === tab.href;
        const Icon = tab.icon;
        return (
          <Link key={tab.href} href={tab.href} className="flex flex-1 flex-col items-center gap-0.5 py-1.5">
            <Icon size={22} color={active ? "white" : "#6b7280"} />
            <span className={`text-xs ${active ? "font-bold text-white" : "text-neutral-500"}`}>{tab.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}

export function StackHeader({ title }: { title: string }) {
  const router = useRouter();
  return (
    <header className="sticky top-0 z-30 flex items-center gap-3 bg-black px-3 py-4">
      <button aria-label="Kembali" onClick={() => router.back()} className="rounded-full p-1">
        <ArrowLeft size={22} />
      </button>
      <h1 className="text-base font-bold tracking-wide">{title}</h1>
    </header>
  );
}

export function ScreenLoader() {
  return (
    <div className="flex min-h-[60vh] items-center justify-center">
      <div className="h-10 w-10 animate-spin rounded-full border-2 border-white/20 border-t-white" />
    </div>
  );
}

export function useRequireAuth() {
  const { isLoggedIn, isFirstLaunch } = useAppSelector((state) => state.auth);
  const router = useRouter();
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (!isFirstLaunch) {
      router.replace("/");
      return;
    }
    if (!isLoggedIn) {
      router.replace("/welcome");
      return;
    }
    setReady(true);
  }, [isLoggedIn, isFirstLaunch, router]);

  return ready && isLoggedIn && isFirstLaunch;
}

export function OfflineBanner() {
  const [online, setOnline] = useState(true);
  useEffect(() => {
    const sync = () => setOnline(navigator.onLine);
    sync();
    window.addEventListener("online", sync);
    window.addEventListener("offline", sync);
    return () => {
      window.removeEventListener("online", sync);
      window.removeEventListener("offline", sync);
    };
  }, []);
  if (online) return null;
  return (
    <div className="mx-3 mb-3 rounded-2xl bg-neutral-900 p-4">
      <p className="font-bold">{t("offline.title")}</p>
      <p className="mt-1 text-sm text-neutral-400">{t("offline.message")}</p>
      <button onClick={() => window.location.reload()} className="mt-3 rounded-full bg-white px-4 py-2 text-sm font-bold text-black">
        {t("offline.retry")}
      </button>
    </div>
  );
}

export function ConfirmModal({
  open,
  title,
  message,
  confirmLabel,
  loading,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  message: string;
  confirmLabel: string;
  loading?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 mx-auto flex w-full max-w-[430px] items-end bg-black/60 px-4 pb-8">
      <div className="w-full rounded-3xl bg-neutral-900 p-5">
        <p className="text-lg font-bold">{title}</p>
        <p className="mt-2 text-sm text-neutral-300">{message}</p>
        <div className="mt-5 flex gap-3">
          <button onClick={onCancel} className="flex-1 rounded-full border border-white/20 py-3 font-semibold">
            {t("settings.cancel")}
          </button>
          <button onClick={onConfirm} disabled={loading} className="flex-1 rounded-full bg-red-600 py-3 font-bold">
            {loading ? "..." : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

export function BellButton({ count }: { count: number }) {
  return (
    <Link href="/notifications" aria-label={t("home.notifications")} className="relative flex h-11 w-11 items-center justify-center rounded-full bg-neutral-900">
      {count > 0 ? (
        <span className="absolute right-0 top-0 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-blue-600 px-1 text-[10px] font-bold">
          {count > 9 ? "9+" : count}
        </span>
      ) : null}
      <Bell size={22} />
    </Link>
  );
}

export function PageTitle({ children }: { children: ReactNode }) {
  return <h1 className="px-4 pb-2 pt-4 text-2xl font-bold uppercase tracking-wide">{children}</h1>;
}

export const alarmIcon = AlarmClock;
