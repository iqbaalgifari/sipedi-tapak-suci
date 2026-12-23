"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { AlarmClock, Camera, ChevronRight, Info, LogOut, Pencil, Trophy, User } from "lucide-react";
import { ConfirmModal, PageTitle, Phone, ScreenLoader, TabBar, showToast, useRequireAuth } from "@/components/chrome";
import { errorMessage } from "@/lib/format";
import { authRepository, notificationRepository } from "@/lib/repositories";
import { t } from "@/lib/strings";
import { setUnreadCount } from "@/lib/unread";
import { logout } from "@/store/authSlice";
import { useAppDispatch } from "@/store/hooks";

function initials(name?: string) {
  const letter = name?.trim()?.[0];
  return letter ? letter.toUpperCase() : "A";
}

export default function SettingsPage() {
  const ready = useRequireAuth();
  const router = useRouter();
  const dispatch = useAppDispatch();
  const fileRef = useRef<HTMLInputElement>(null);
  const [profile, setProfile] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [photoOpen, setPhotoOpen] = useState(false);
  const [logoutOpen, setLogoutOpen] = useState(false);
  const [logoutLoading, setLogoutLoading] = useState(false);
  const [prefs, setPrefs] = useState({ achievements: true, reminders: true });

  const load = useCallback(async () => {
    try {
      const [profileRes, prefRes] = await Promise.allSettled([
        authRepository.GetProfile(),
        notificationRepository.GetPreferences(),
      ]);
      if (profileRes.status === "fulfilled" && profileRes.value?.status === 200) setProfile(profileRes.value.data);
      if (prefRes.status === "fulfilled" && prefRes.value?.status === 200) setPrefs(prefRes.value.data);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (ready) load();
  }, [ready, load]);

  const toggle = async (key: "achievements" | "reminders", value: boolean) => {
    const previous = prefs;
    setPrefs({ ...prefs, [key]: value });
    try {
      await notificationRepository.UpdatePreferences({ [key]: value });
    } catch (error) {
      setPrefs(previous);
      showToast("error", t("toast.error"), errorMessage(error, "Gagal memperbarui preferensi."));
    }
  };

  const upload = async (file: File) => {
    setPhotoOpen(false);
    setLoading(true);
    try {
      const form = new FormData();
      form.append("image", file);
      const response = await authRepository.UpdateImage(form);
      if (response.status === 200) {
        showToast("success", t("toast.success"), response.message || "Foto profil berhasil diperbarui.");
        await load();
      }
    } catch (error) {
      showToast("error", t("toast.error"), errorMessage(error, "Gagal mengunggah foto."));
    } finally {
      setLoading(false);
    }
  };

  const removePhoto = async () => {
    setPhotoOpen(false);
    setLoading(true);
    try {
      const response = await authRepository.DeleteImage();
      if (response.status === 200) {
        showToast("success", t("toast.success"), response.message || "Foto profil berhasil dihapus.");
        await load();
      }
    } catch (error) {
      showToast("error", t("toast.error"), errorMessage(error, "Gagal menghapus foto profil."));
    } finally {
      setLoading(false);
    }
  };

  const signOut = async () => {
    setLogoutLoading(true);
    try {
      setUnreadCount(0);
      const response = await authRepository.Logout();
      if (response.status === 201) {
        dispatch(logout());
        showToast("success", t("toast.success"), response.message || "Berhasil keluar.");
        router.replace("/welcome");
      }
    } catch (error) {
      showToast("error", t("toast.error"), errorMessage(error, "Gagal keluar dari akun."));
    } finally {
      setLogoutLoading(false);
      setLogoutOpen(false);
    }
  };

  const classes = profile?.classes ?? [];
  const classSummary = classes.length
    ? classes
        .map((item: any) => {
          const detail = item.weight_class_name ? `, ${item.weight_class_name}` : item.seni_category_name ? `, ${item.seni_category_name}` : "";
          return `${item.class_name} (${item.age_group_name ?? "-"}${detail})`;
        })
        .join(", ")
    : "Belum terdaftar di kelas";

  return (
    <Phone>
      <PageTitle>{t("tapaksuci.settings")}</PageTitle>
      {!ready || (loading && !profile) ? (
        <ScreenLoader />
      ) : (
        <div className="flex flex-col gap-5 px-3">
          <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-blue-500 to-blue-800 p-4">
            <div className="flex items-center gap-3">
              <button onClick={() => setPhotoOpen(true)} className="relative h-[72px] w-[72px] shrink-0">
                {profile?.image ? (
                  <img src={profile.image} alt="" className="h-full w-full rounded-full object-cover" />
                ) : (
                  <span className="flex h-full w-full items-center justify-center rounded-full bg-neutral-800 text-3xl font-bold">
                    {initials(profile?.username)}
                  </span>
                )}
                <span className="absolute bottom-0 right-0 flex h-7 w-7 items-center justify-center rounded-full bg-white text-black">
                  <Camera size={14} />
                </span>
              </button>
              <div className="min-w-0 flex-1">
                <p className="truncate text-lg font-bold">{profile?.username}</p>
                <p className="truncate text-sm text-blue-100">{profile?.email?.email}</p>
                <span className="mt-1 inline-flex items-center gap-1 rounded-full bg-white/20 px-2 py-0.5 text-xs font-medium">
                  ⚡ {t("settings.fighter")}
                </span>
              </div>
              <Link href="/settings/profile" aria-label="Ubah profil" className="flex h-10 w-10 items-center justify-center rounded-full bg-white/20">
                <Pencil size={18} />
              </Link>
            </div>
          </div>

          {classes.length > 0 ? (
            <div className="flex flex-wrap gap-2 px-1">
              {classes.map((item: any) => (
                <span key={item.id} className="rounded-full border border-neutral-800 bg-neutral-900 px-3 py-1.5 text-xs font-medium text-blue-300">
                  {item.class_type}: {item.class_name} • {item.age_group_name ?? "-"}
                  {item.weight_class_name ? ` • ${item.weight_class_name} (${item.min_weight_kg}–${item.max_weight_kg} kg)` : ""}
                  {item.seni_category_name ? ` • ${item.seni_category_name}` : ""}
                </span>
              ))}
            </div>
          ) : null}

          <section className="flex flex-col gap-2">
            <p className="px-1 text-sm text-neutral-400">{t("settings.account")}</p>
            <Link href="/settings/profile" className="flex items-center gap-3 rounded-2xl bg-neutral-900 p-3.5">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-neutral-800"><User size={18} /></span>
              <span className="min-w-0 flex-1">
                <span className="block font-semibold">{t("settings.profile")}</span>
                <span className="block truncate text-sm text-neutral-400">{classSummary}</span>
              </span>
              <ChevronRight size={18} className="text-neutral-400" />
            </Link>
          </section>

          <section className="flex flex-col gap-2">
            <p className="px-1 text-sm text-neutral-400">{t("settings.prefs")}</p>
            <div className="overflow-hidden rounded-2xl bg-neutral-900">
              <label className="flex items-center gap-3 border-b border-white/5 p-3.5">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-neutral-800"><Trophy size={18} /></span>
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold">{t("settings.achievements")}</span>
                  <span className="block text-sm text-neutral-400">{t("settings.achievements_hint")}</span>
                </span>
                <span className="relative inline-flex shrink-0">
                  <input type="checkbox" checked={prefs.achievements} onChange={(event) => toggle("achievements", event.target.checked)} className="peer sr-only" />
                  <span className="h-6 w-11 rounded-full bg-neutral-700 peer-checked:bg-blue-600" />
                  <span className="absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white transition peer-checked:translate-x-5" />
                </span>
              </label>
              <label className="flex items-center gap-3 p-3.5">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-neutral-800"><AlarmClock size={18} /></span>
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold">{t("settings.reminders")}</span>
                  <span className="block text-sm text-neutral-400">{t("settings.reminders_hint")}</span>
                </span>
                <span className="relative inline-flex shrink-0">
                  <input type="checkbox" checked={prefs.reminders} onChange={(event) => toggle("reminders", event.target.checked)} className="peer sr-only" />
                  <span className="h-6 w-11 rounded-full bg-neutral-700 peer-checked:bg-blue-600" />
                  <span className="absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white transition peer-checked:translate-x-5" />
                </span>
              </label>
            </div>
          </section>

          <section className="flex flex-col gap-2">
            <p className="px-1 text-sm text-neutral-400">{t("settings.more")}</p>
            <Link href="/settings/about" className="flex items-center gap-3 rounded-2xl bg-neutral-900 p-3.5">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-neutral-800"><Info size={18} /></span>
              <span className="flex-1 font-semibold">{t("settings.about")}</span>
              <ChevronRight size={18} className="text-neutral-400" />
            </Link>
          </section>

          <button onClick={() => setLogoutOpen(true)} className="flex items-center gap-3 rounded-2xl bg-neutral-900 p-3.5 text-left text-red-500">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-neutral-800"><LogOut size={18} /></span>
            <span className="font-semibold">{t("settings.logout")}</span>
          </button>
        </div>
      )}

      {photoOpen ? (
        <div className="fixed inset-0 z-50 mx-auto flex w-full max-w-[430px] items-end bg-black/60 px-4 pb-8">
          <div className="w-full rounded-3xl bg-neutral-900 p-4">
            <button onClick={() => fileRef.current?.click()} className="w-full rounded-2xl py-3 font-semibold">Pilih dari galeri</button>
            {profile?.image ? (
              <button onClick={() => void removePhoto()} className="w-full rounded-2xl py-3 font-semibold text-red-400">Hapus foto</button>
            ) : null}
            <button onClick={() => setPhotoOpen(false)} className="w-full rounded-2xl py-3 text-neutral-400">{t("settings.cancel")}</button>
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              hidden
              onChange={(event) => {
                const file = event.target.files?.[0];
                if (file) void upload(file);
                event.target.value = "";
              }}
            />
          </div>
        </div>
      ) : null}

      <ConfirmModal
        open={logoutOpen}
        title={t("settings.logout_title")}
        message={t("settings.logout_message")}
        confirmLabel={t("settings.logout")}
        loading={logoutLoading}
        onConfirm={() => void signOut()}
        onCancel={() => setLogoutOpen(false)}
      />
      <TabBar />
    </Phone>
  );
}
