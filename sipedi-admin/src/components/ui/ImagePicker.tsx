import { useEffect, useRef, useState, type ChangeEvent } from "react";
import { ImagePlus } from "lucide-react";
import { useTranslation } from "react-i18next";
import { IMAGE_TYPES } from "@/utils/imageFile";

type ImagePickerProps = {
  value: File | null;
  onChange: (file: File | null) => void;
  currentUrl?: string | null;   // gambar yang sudah tersimpan (untuk edit)
  error?: string;
  className?: string;           // tinggi area gambar
  optional?: boolean;           // tampilkan label "Opsional" di area kosong
  removeCurrent?: boolean;      // (edit) gambar yang tersimpan akan dihapus
  onRemoveCurrentChange?: (remove: boolean) => void; // kalau diisi, tombol hapus gambar tersimpan muncul
};

export default function ImagePicker({
  value, onChange, currentUrl, error, className = "h-44", optional, removeCurrent, onRemoveCurrentChange,
}: ImagePickerProps) {
  const { t } = useTranslation();
  const [preview, setPreview] = useState<string | null>(null);
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const previewRef = useRef<string | null>(null);

  // Bebaskan URL sementara saat komponen dilepas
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
    e.target.value = "";   // supaya file yang sama bisa dipilih lagi
    if (file) {
      setFile(file);
      onRemoveCurrentChange?.(false); // file baru menggantikan, jadi batalkan "hapus yang lama"
    }
  };

  // Gambar tersimpan hanya ditampilkan kalau belum ditandai untuk dihapus
  const current = !removeCurrent && currentUrl && failedSrc !== currentUrl ? currentUrl : null;
  const src = value ? preview : current;

  return (
    <div>
      <label
        className={`relative flex cursor-pointer items-center justify-center overflow-hidden rounded-2xl border border-dashed bg-slate-50 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-brand/30 ${
          error ? "border-red-400" : "border-slate-300 hover:border-slate-400"
        } ${className}`}
      >
        <input type="file" accept={IMAGE_TYPES.join(",")} onChange={handleChange} className="sr-only" />

        {src ? (
          <>
            <img
              src={src}
              alt=""
              onError={() => currentUrl && setFailedSrc(currentUrl)}
              className="size-full object-cover"
            />
            <span className="absolute bottom-2 left-2 rounded-full bg-black/70 px-3 py-1 text-[11px] font-medium text-white">
              {t("imagePicker.change")}
            </span>
          </>
        ) : (
          <span className="flex flex-col items-center gap-2 text-xs text-slate-400">
            <ImagePlus size={24} />
            {t("imagePicker.choose")}
            {optional && <span className="text-[11px] text-slate-400">{t("imagePicker.optional")}</span>}
          </span>
        )}
      </label>

      {value && (
        <button type="button" onClick={() => setFile(null)} className="mt-1.5 text-xs text-slate-500 hover:text-slate-800">
          {t("imagePicker.removeSelected")}
        </button>
      )}
      {onRemoveCurrentChange && currentUrl && !value && (
        <button
          type="button"
          onClick={() => onRemoveCurrentChange(!removeCurrent)}
          className="mt-1.5 text-xs text-slate-500 hover:text-slate-800"
        >
          {removeCurrent ? t("imagePicker.keepCurrent") : t("imagePicker.removeCurrent")}
        </button>
      )}
      {error && <p role="alert" className="mt-1 text-xs text-red-500">{error}</p>}
    </div>
  );
}