import { useEffect, useRef, useState, type ChangeEvent } from "react";
import { Video } from "lucide-react";
import { useTranslation } from "react-i18next";
import { VIDEO_TYPES } from "@/utils/imageFile";

type VideoPickerProps = {
  value: File | null;
  onChange: (file: File | null) => void;
  currentUrl?: string | null; // video yang sudah tersimpan (untuk edit)
  error?: string;
  className?: string;         // tinggi area video
  optional?: boolean;         // tampilkan label "Opsional" di area kosong
  removeCurrent?: boolean;    // (edit) video yang tersimpan akan dihapus
  onRemoveCurrentChange?: (remove: boolean) => void; // kalau diisi, tombol hapus video tersimpan muncul
};

export default function VideoPicker({
  value, onChange, currentUrl, error, className = "h-44", optional, removeCurrent, onRemoveCurrentChange,
}: VideoPickerProps) {
  const { t } = useTranslation();
  const inputRef = useRef<HTMLInputElement>(null);
  const previewRef = useRef<string | null>(null);
  const [preview, setPreview] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      if (previewRef.current) URL.revokeObjectURL(previewRef.current);
    };
  }, []);

  const setFile = (file: File | null) => {
    if (previewRef.current) URL.revokeObjectURL(previewRef.current);
    previewRef.current = file ? URL.createObjectURL(file) : null;
    setPreview(previewRef.current);
    onChange(file);
  };

  const handleChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] ?? null;
    e.target.value = "";
    if (file) {
      setFile(file);
      onRemoveCurrentChange?.(false); // file baru menggantikan, jadi batalkan "hapus yang lama"
    }
  };

  // Video tersimpan hanya ditampilkan kalau belum ditandai untuk dihapus
  const current = removeCurrent ? null : currentUrl ?? null;
  const src = value ? preview : current;

  return (
    <div>
      <div
        className={`overflow-hidden rounded-2xl border border-dashed bg-slate-50 ${
          error ? "border-red-400" : "border-slate-300"
        } ${className}`}
      >
        {src ? (
          <video key={src} src={src} controls preload="metadata" className="size-full bg-black object-contain" />
        ) : (
          <div className="flex size-full flex-col items-center justify-center gap-2 text-xs text-slate-400">
            <Video size={24} />
            {t("videoPicker.none")}
            {optional && <span className="text-[11px] text-slate-400">{t("videoPicker.optional")}</span>}
          </div>
        )}
      </div>

      <input ref={inputRef} type="file" accept={VIDEO_TYPES.join(",")} onChange={handleChange} className="sr-only" />

      <div className="mt-2 flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          className="rounded-full border border-slate-200 px-4 py-1.5 text-xs font-medium text-slate-600 transition hover:bg-slate-50"
        >
          {src ? t("videoPicker.change") : t("videoPicker.choose")}
        </button>
        {value && (
          <>
            <button type="button" onClick={() => setFile(null)} className="text-xs text-slate-500 hover:text-slate-800">
              {t("videoPicker.removeSelected")}
            </button>
            <span className="min-w-0 truncate text-xs text-slate-400">{value.name}</span>
          </>
        )}
        {onRemoveCurrentChange && currentUrl && !value && (
          <button
            type="button"
            onClick={() => onRemoveCurrentChange(!removeCurrent)}
            className="text-xs text-slate-500 hover:text-slate-800"
          >
            {removeCurrent ? t("videoPicker.keepCurrent") : t("videoPicker.removeCurrent")}
          </button>
        )}
      </div>
      {error && <p role="alert" className="mt-1 text-xs text-red-500">{error}</p>}
    </div>
  );
}