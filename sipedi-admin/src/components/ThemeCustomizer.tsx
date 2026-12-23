import { useEffect, useState } from "react";
import { Check, Palette, RotateCcw, Save, Sparkles } from "lucide-react";
import { useAdminTheme } from "@/context/ThemeContext";
import {
  ADMIN_THEME_GROUPS,
  ADMIN_THEME_PRESETS,
  DEFAULT_ADMIN_THEME,
  isDefaultAdminTheme,
  type AdminTheme,
  type AdminThemeKey,
} from "@/theme/adminTheme";

const HEX_RE = /^#[0-9a-fA-F]{6}$/;

function PresetSwatch({ theme }: { theme: AdminTheme }) {
  const dots = [theme.pageBg, theme.surfaceBg, theme.navActiveBg, theme.heroBgFrom, theme.accentColor];
  return (
    <span className="flex items-center -space-x-1">
      {dots.map((color, idx) => (
        <span
          key={idx}
          className="size-4 rounded-full border border-black/15 shadow-2xs"
          style={{ backgroundColor: color }}
        />
      ))}
    </span>
  );
}

export default function ThemeCustomizer({ onClose }: { onClose?: () => void }) {
  const {
    theme,
    savedTheme,
    isPreviewing,
    isSaving,
    saveError,
    previewTheme,
    discardPreview,
    saveTheme,
    resetTheme,
  } = useAdminTheme();

  const [draft, setDraft] = useState<AdminTheme>(theme);
  const [hexInputs, setHexInputs] = useState<Record<string, string>>({});
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!isPreviewing) {
      setDraft(savedTheme);
      setHexInputs({});
    }
  }, [savedTheme, isPreviewing]);

  const applyDraft = (next: AdminTheme) => {
    setSavedNotice(null);
    setDraft(next);
    previewTheme(next);
  };

  const handleFieldColor = (key: AdminThemeKey, hex: string) => {
    const clean = hex.trim().toLowerCase();
    setHexInputs((prev) => ({ ...prev, [key]: clean }));
    if (HEX_RE.test(clean)) {
      applyDraft({ ...draft, [key]: clean });
    }
  };

  const handlePreset = (presetTheme: AdminTheme) => {
    setHexInputs({});
    applyDraft({ ...presetTheme });
  };

  const handleSave = async () => {
    try {
      await saveTheme(draft);
      setSavedNotice("Preferensi tema warna Anda berhasil disimpan.");
    } catch {
      // error displayed via saveError from context
    }
  };

  const handleReset = async () => {
    try {
      setHexInputs({});
      await resetTheme();
      setDraft(DEFAULT_ADMIN_THEME);
      setSavedNotice("Tema warna dikembalikan ke default Hitam Putih.");
    } catch {
      // error displayed via saveError from context
    }
  };

  const handleCancelPreview = () => {
    setHexInputs({});
    setSavedNotice(null);
    setDraft(savedTheme);
    discardPreview();
    onClose?.();
  };

  const hasUnsavedChanges =
    JSON.stringify(draft) !== JSON.stringify(savedTheme);

  return (
    <div className="space-y-6">
      {/* Preset Tema */}
      <div>
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500">
              <Sparkles size={13} />
              Pilihan Preset Tema
            </h3>
            <p className="mt-0.5 text-xs text-slate-400">
              Pilih preset cepat atau sesuaikan warna satu per satu di bawah (pratinjau langsung aktif).
            </p>
          </div>
        </div>

        <div className="mt-3 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
          {ADMIN_THEME_PRESETS.map((preset) => {
            const active =
              (Object.keys(DEFAULT_ADMIN_THEME) as AdminThemeKey[]).every(
                (k) => draft[k].toLowerCase() === preset.theme[k].toLowerCase()
              );

            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => handlePreset(preset.theme)}
                className={`flex flex-col gap-2 rounded-2xl border p-3.5 text-left transition ${
                  active
                    ? "border-brand bg-slate-50 ring-2 ring-brand/20"
                    : "border-slate-200 hover:bg-slate-50"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <PresetSwatch theme={preset.theme} />
                  {active && (
                    <span className="inline-flex size-5 items-center justify-center rounded-full bg-black text-white">
                      <Check size={12} />
                    </span>
                  )}
                </div>
                <div>
                  <p className="text-xs font-semibold text-slate-900">{preset.name}</p>
                  <p className="mt-0.5 text-[11px] leading-snug text-slate-400">{preset.description}</p>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Kustomisasi Warna Detail */}
      <div className="space-y-4">
        <div className="flex items-center gap-1.5">
          <Palette size={14} className="text-slate-500" />
          <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Kustomisasi Warna Detail
          </h3>
        </div>

        <div className="grid gap-4">
          {ADMIN_THEME_GROUPS.map((group) => (
            <div key={group.id} className="rounded-2xl border border-slate-200 p-4">
              <p className="text-xs font-semibold text-slate-900">{group.title}</p>
              <p className="mt-0.5 text-[11px] text-slate-400">{group.description}</p>

              <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {group.fields.map((field) => {
                  const val = draft[field.key];
                  const inputVal = hexInputs[field.key] ?? val;

                  return (
                    <div
                      key={field.key}
                      className="flex items-center justify-between gap-2.5 rounded-xl border border-slate-200 bg-slate-50 p-2.5"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-xs font-medium text-slate-900">{field.label}</p>
                        <p className="truncate text-[10px] text-slate-400">{field.hint}</p>
                      </div>

                      <div className="flex shrink-0 items-center gap-1.5">
                        <input
                          type="text"
                          value={inputVal}
                          maxLength={7}
                          aria-label={`Kode hex ${field.label}`}
                          onChange={(e) => handleFieldColor(field.key, e.target.value)}
                          onBlur={() =>
                            setHexInputs((prev) => {
                              const next = { ...prev };
                              delete next[field.key];
                              return next;
                            })
                          }
                          className="h-8 w-[4.4rem] rounded-lg border border-slate-200 bg-white px-2 text-center font-mono text-[11px] uppercase text-slate-700 outline-none focus:border-brand"
                        />
                        <input
                          type="color"
                          value={val}
                          aria-label={`Pilih warna ${field.label}`}
                          onChange={(e) => handleFieldColor(field.key, e.target.value)}
                          className="size-8 cursor-pointer rounded-lg border border-slate-200 bg-transparent p-0.5"
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Feedback & Aksi */}
      {saveError && (
        <p role="alert" className="rounded-xl bg-red-50 px-4 py-2.5 text-xs text-red-600">
          {saveError}
        </p>
      )}
      {savedNotice && !hasUnsavedChanges && (
        <p role="status" className="rounded-xl bg-teal-50 px-4 py-2.5 text-xs font-medium text-teal-700">
          {savedNotice}
        </p>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
        <button
          type="button"
          onClick={() => void handleReset()}
          disabled={isSaving || (isDefaultAdminTheme(draft) && isDefaultAdminTheme(savedTheme))}
          className="inline-flex h-10 items-center gap-2 rounded-full border border-slate-200 px-4 text-xs font-medium text-slate-600 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
        >
          <RotateCcw size={14} />
          Reset ke Hitam Putih (Default)
        </button>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleCancelPreview}
            disabled={isSaving}
            className="h-10 rounded-full px-4 text-xs font-medium text-slate-500 transition hover:bg-slate-100 disabled:opacity-40"
          >
            {hasUnsavedChanges ? "Batalkan Pratinjau" : "Tutup"}
          </button>

          <button
            type="button"
            onClick={() => void handleSave()}
            disabled={isSaving || !hasUnsavedChanges}
            className="inline-flex h-10 items-center gap-2 rounded-full bg-black px-5 text-xs font-medium text-white transition hover:bg-neutral-800 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Save size={14} />
            {isSaving ? "Menyimpan..." : "Simpan Preferensi Warna"}
          </button>
        </div>
      </div>
    </div>
  );
}
