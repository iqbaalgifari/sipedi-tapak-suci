import { useState } from "react";
import { Link } from "react-router-dom";
import { Controller, useForm } from "react-hook-form";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ArrowRight, Clock, Dumbbell, Layers, Pencil, Trash2 } from "lucide-react";
import FormField from "@/components/ui/FormField";
import ImagePicker from "@/components/ui/ImagePicker";
import CopyLinkButton from "@/components/ui/CopyLinkButton";
import { inputClass, textareaClass } from "@/components/ui/FormStyles";
import { invalidateCoaching } from "@/hooks/useCoaching";
import type { ApiError } from "@/repository/AuthRepository";
import { TrainingRepository, type Training } from "@/repository/CoachingRepository";
import { trainingDeeplink } from "@/utils/deeplink";
import { MAX_ESTIMATED_MINUTES, validateEstimatedMinutes } from "@/utils/estimatedTime";
import { formatMinutes } from "@/utils/format";
import { validateImage } from "@/utils/imageFile";

type Mode = "view" | "edit" | "delete";
type EditValues = { name: string; description: string; estimated_minutes: string; image: File | null };

const glassButton =
  "flex size-9 items-center justify-center rounded-full bg-black/30 text-white backdrop-blur transition";

const toDefaults = (tr: Training): EditValues => ({
  name: tr.training_name,
  description: tr.training_description,
  estimated_minutes: tr.estimated_minutes != null ? String(tr.estimated_minutes) : "",
  image: null,
});

export default function TrainingCard({ training }: { training: Training }) {
  const queryClient = useQueryClient();
  const [mode, setMode] = useState<Mode>("view");
  const [failedSrc, setFailedSrc] = useState<string | null>(null);

  const {
    control,
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<EditValues>({ defaultValues: toDefaults(training) });

  const update = useMutation<unknown, ApiError, EditValues>({
    mutationFn: (v) =>
      TrainingRepository.update(training.id, {
        name: v.name.trim(),
        description: v.description.trim(),
        estimated_minutes: Number(v.estimated_minutes),
        image: v.image,
      }),
    onSuccess: async () => {
      await invalidateCoaching(queryClient);
      setMode("view");
    },
  });

  const remove = useMutation<unknown, ApiError, void>({
    mutationFn: () => TrainingRepository.remove(training.id),
    onSuccess: () => invalidateCoaching(queryClient),
  });

  const to = `/detail-latihan/${training.id}`;
  const src = training.training_image && failedSrc !== training.training_image ? training.training_image : null;
  const count = training.exerciseCount !== undefined ? Number(training.exerciseCount) : null;
  const estimated = training.estimated_minutes != null ? Number(training.estimated_minutes) : null;

  if (mode === "edit") {
    return (
      <article className="flex flex-col rounded-3xl bg-white p-4 shadow-sm">
        <form onSubmit={handleSubmit((v) => update.mutate(v))} noValidate className="flex flex-col gap-3">
          <Controller
            control={control}
            name="image"
            rules={{ validate: (file) => validateImage(file, false) }}
            render={({ field, fieldState }) => (
              <ImagePicker
                value={field.value}
                onChange={field.onChange}
                currentUrl={training.training_image}
                error={fieldState.error?.message}
              />
            )}
          />

          <FormField label="Nama Latihan" error={errors.name?.message}>
            <input
              type="text"
              aria-invalid={!!errors.name}
              className={inputClass(!!errors.name)}
              {...register("name", { validate: (v) => v.trim() !== "" || "Nama latihan wajib diisi" })}
            />
          </FormField>

          <FormField label="Perkiraan Durasi (menit)" error={errors.estimated_minutes?.message}>
            <input
              type="number"
              inputMode="numeric"
              min={1}
              max={MAX_ESTIMATED_MINUTES}
              step={1}
              aria-invalid={!!errors.estimated_minutes}
              className={inputClass(!!errors.estimated_minutes)}
              {...register("estimated_minutes", { validate: validateEstimatedMinutes })}
            />
          </FormField>

          <FormField label="Deskripsi" error={errors.description?.message}>
            <textarea
              rows={3}
              aria-invalid={!!errors.description}
              className={textareaClass(!!errors.description)}
              {...register("description", {
                validate: (v) => v.trim() !== "" || "Deskripsi wajib diisi",
                maxLength: { value: 255, message: "Deskripsi maksimal 255 karakter" },
              })}
            />
          </FormField>

          {update.error && <p role="alert" className="text-xs text-red-500">{update.error.message}</p>}

          <div className="flex items-center gap-3">
            <button
              type="submit"
              disabled={update.isPending}
              className="h-10 rounded-full bg-black px-5 text-xs font-medium text-white transition hover:bg-neutral-800 disabled:opacity-40"
            >
              {update.isPending ? "Menyimpan..." : "Simpan perubahan"}
            </button>
            <button
              type="button"
              onClick={() => setMode("view")}
              disabled={update.isPending}
              className="text-xs text-slate-500 hover:text-slate-800"
            >
              Batal
            </button>
          </div>
        </form>
      </article>
    );
  }

  return (
    <article className="group relative overflow-hidden rounded-3xl bg-linear-to-br from-neutral-800 to-black p-4 text-white shadow-sm transition duration-300 hover:-translate-y-1 hover:shadow-xl">
      <div className="pointer-events-none absolute -bottom-16 -right-16 size-48 rounded-full bg-white/10" />
      <div className="pointer-events-none absolute -left-10 -top-10 size-32 rounded-full bg-white/5" />

      <Link
        to={to}
        aria-label={`Buka ${training.training_name}`}
        className="absolute inset-0 z-10 rounded-3xl outline-none focus-visible:ring-2 focus-visible:ring-white"
      />

      <div className="relative flex items-center justify-between">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-black/30 px-3 py-1.5 text-[11px] font-medium backdrop-blur">
          <Dumbbell size={12} />
          Latihan
        </span>

        {mode === "view" && (
          <div className="relative z-20 flex gap-2">
            <CopyLinkButton
              url={trainingDeeplink(training.id)}
              label={`Salin tautan ${training.training_name}`}
              className="bg-black/30"
            />
            <button
              type="button"
              onClick={() => {
                reset(toDefaults(training));
                update.reset();
                setMode("edit");
              }}
              aria-label={`Ubah ${training.training_name}`}
              className={`${glassButton} hover:bg-white hover:text-black`}
            >
              <Pencil size={16} />
            </button>
            <button
              type="button"
              onClick={() => {
                remove.reset();
                setMode("delete");
              }}
              aria-label={`Hapus ${training.training_name}`}
              className={`${glassButton} hover:bg-red-500`}
            >
              <Trash2 size={16} />
            </button>
          </div>
        )}
      </div>

      <div className="relative mt-4 h-40 overflow-hidden rounded-2xl bg-black/30 ring-1 ring-white/25">
        {src ? (
          <img
            src={src}
            alt=""
            onError={() => setFailedSrc(training.training_image)}
            className="size-full object-cover transition duration-500 group-hover:scale-105"
          />
        ) : (
          <div className="flex size-full items-center justify-center text-white/40">
            <Layers size={32} />
          </div>
        )}
      </div>

      <div className="relative mt-4">
        <h3 className="truncate text-lg font-bold" title={training.training_name}>
          {training.training_name}
        </h3>
        <p className="mt-1 line-clamp-2 min-h-8 text-xs text-white/70">{training.training_description}</p>
      </div>

      <div className="relative mt-4 flex items-center justify-between">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-white/80">
          {count !== null && (
            <span className="inline-flex items-center gap-1.5">
              <Dumbbell size={14} />
              {count} gerakan
            </span>
          )}
          {estimated !== null && (
            <span className="inline-flex items-center gap-1.5" title="Perkiraan waktu untuk menyelesaikan latihan ini">
              <Clock size={14} />~{formatMinutes(estimated)}
            </span>
          )}
        </div>
        <span className="admin-keep-light flex size-9 items-center justify-center rounded-full bg-white text-black transition group-hover:scale-110">
          <ArrowRight size={16} />
        </span>
      </div>

      {mode === "delete" && (
        <div className="absolute inset-0 z-30 flex flex-col justify-end bg-black/85 p-5 text-white backdrop-blur-sm">
          <p className="text-sm font-semibold">Hapus “{training.training_name}”?</p>
          <p className="mt-1 text-xs text-white/60">
            Gerakan beserta file-nya ikut terhapus. Latihan tidak dapat dihapus jika masih dipakai pada jadwal program.
          </p>

          {remove.error && <p role="alert" className="mt-2 text-xs text-red-300">{remove.error.message}</p>}

          <div className="mt-4 flex items-center gap-3">
            <button
              type="button"
              onClick={() => remove.mutate()}
              disabled={remove.isPending}
              className="h-10 rounded-full bg-red-500 px-5 text-xs font-medium text-white transition hover:bg-red-600 disabled:opacity-40"
            >
              {remove.isPending ? "Menghapus..." : "Hapus"}
            </button>
            <button
              type="button"
              onClick={() => setMode("view")}
              disabled={remove.isPending}
              className="text-xs text-white/70 hover:text-white"
            >
              Batal
            </button>
          </div>
        </div>
      )}
    </article>
  );
}
