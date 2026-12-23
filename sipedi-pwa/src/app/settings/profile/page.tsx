"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Camera, Mail, User } from "lucide-react";
import { Phone, ScreenLoader, StackHeader, showToast, useRequireAuth } from "@/components/chrome";
import { errorMessage } from "@/lib/format";
import { authRepository } from "@/lib/repositories";
import { t } from "@/lib/strings";

function initials(name?: string) {
  const letter = name?.trim()?.[0];
  return letter ? letter.toUpperCase() : "A";
}

export default function EditProfilePage() {
  const ready = useRequireAuth();
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement>(null);
  const loaded = useRef(false);
  const [initial, setInitial] = useState({ username: "", email: "", image: "" });
  const [classes, setClasses] = useState<any[]>([]);
  const [username, setUsername] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [usernameError, setUsernameError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [screenLoading, setScreenLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      const response = await authRepository.GetProfile();
      if (response.status === 200) {
        const data = {
          username: response.data.username || "",
          email: response.data.email?.email || "",
          image: response.data.image || "",
        };
        setInitial(data);
        setClasses(response.data.classes ?? []);
        if (!loaded.current) {
          setUsername(data.username);
          loaded.current = true;
        }
      }
    } finally {
      setScreenLoading(false);
    }
  }, []);

  useEffect(() => {
    if (ready) load();
  }, [ready, load]);

  const trimmed = username.trim();
  const dirty = trimmed !== initial.username || !!file;
  const valid = trimmed.length > 0;

  const save = async () => {
    setLoading(true);
    setUsernameError(null);
    try {
      const usernameChanged = trimmed !== initial.username;
      const form = new FormData();
      if (usernameChanged) form.append("username", trimmed);
      if (file) form.append("image", file);
      const response = usernameChanged ? await authRepository.UpdateUserProfile(form) : await authRepository.UpdateImage(form);
      if (response.status === 200) {
        showToast("success", t("toast.success"), response.message || "Profil berhasil diperbarui.");
        router.back();
      }
    } catch (error) {
      const message = errorMessage(error, "Gagal memperbarui profil.");
      if (message.toLowerCase().includes("nama")) setUsernameError(message);
      else showToast("error", t("toast.error"), message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Phone pad={false}>
      <StackHeader title={t("header.profile")} />
      {!ready || screenLoading ? (
        <ScreenLoader />
      ) : (
        <>
          <div className="flex flex-col gap-5 px-3.5 pb-32 pt-4">
            <div className="flex flex-col items-center gap-2.5">
              <button onClick={() => fileRef.current?.click()} className="relative h-[104px] w-[104px]" aria-label={t("profile.photo")}>
                {preview || initial.image ? (
                  <img src={preview || initial.image} alt="" className="h-full w-full rounded-full object-cover" />
                ) : (
                  <span className="flex h-full w-full items-center justify-center rounded-full bg-neutral-800 text-4xl font-bold">{initials(username)}</span>
                )}
                <span className="absolute bottom-0 right-0 flex h-[34px] w-[34px] items-center justify-center rounded-full bg-blue-600">
                  <Camera size={16} />
                </span>
              </button>
              <button onClick={() => fileRef.current?.click()} className="font-medium text-white">{t("profile.photo")}</button>
              <input
                ref={fileRef}
                hidden
                type="file"
                accept="image/*"
                onChange={(event) => {
                  const next = event.target.files?.[0];
                  if (!next) return;
                  setFile(next);
                  setPreview(URL.createObjectURL(next));
                }}
              />
            </div>

            <label className="flex flex-col gap-1.5">
              <span className="text-sm">{t("profile.name")}</span>
              <span className="flex items-center gap-2 rounded-2xl bg-neutral-900 px-3">
                <User size={18} className="text-neutral-400" />
                <input
                  value={username}
                  maxLength={50}
                  onChange={(event) => {
                    setUsername(event.target.value);
                    setUsernameError(null);
                  }}
                  className="w-full bg-transparent py-3.5 outline-none"
                />
              </span>
              {usernameError ? <span className="text-sm text-red-400">{usernameError}</span> : null}
            </label>

            <div className="flex flex-col gap-1.5">
              <span className="text-sm">{t("profile.email")}</span>
              <span className="flex items-center gap-2 rounded-2xl bg-neutral-900 px-3 py-3.5 text-neutral-300">
                <Mail size={18} className="text-neutral-400" />
                {initial.email}
              </span>
              <p className="text-xs text-neutral-400">{t("profile.email_hint")}</p>
            </div>

            <div className="flex flex-col gap-2">
              <p className="font-bold">{t("profile.classes")}</p>
              {classes.length === 0 ? (
                <div className="rounded-2xl bg-neutral-900 p-4 text-sm text-neutral-400">{t("profile.no_class")}</div>
              ) : (
                classes.map((item) => (
                  <div key={item.id} className="flex items-center justify-between gap-3 rounded-2xl bg-neutral-900 p-4">
                    <div>
                      <p className="font-bold">{item.class_name}</p>
                      <p className="text-[13px] text-neutral-400">Golongan Umur: {item.age_group_name ?? "-"}</p>
                      {item.weight_class_name ? (
                        <p className="text-xs text-neutral-400">Kelas Berat: {item.weight_class_name} ({item.min_weight_kg}–{item.max_weight_kg} kg)</p>
                      ) : null}
                      {item.seni_category_name ? <p className="text-xs text-neutral-400">Kategori TGR: {item.seni_category_name}</p> : null}
                    </div>
                    <span className="rounded-full bg-blue-100 px-2.5 py-1 text-xs font-bold text-blue-700">{item.class_type}</span>
                  </div>
                ))
              )}
            </div>
          </div>
          <div className="fixed bottom-0 left-1/2 z-20 w-full max-w-[430px] -translate-x-1/2 bg-black px-4 py-4">
            <button
              disabled={!dirty || !valid || loading}
              onClick={() => void save()}
              className="w-full rounded-full bg-white py-4 font-bold text-black disabled:bg-neutral-800 disabled:text-neutral-500"
            >
              {loading ? "..." : t("profile.save")}
            </button>
          </div>
        </>
      )}
    </Phone>
  );
}
