import { useState } from "react";
import { Link } from "react-router-dom";
import { Controller, useForm } from "react-hook-form";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Dumbbell, Play, Repeat, Route, Timer } from "lucide-react";
import { useTranslation } from "react-i18next";
import CardActions from "@/components/ui/CardActions";
import DeleteConfirm from "@/components/ui/DeleteConfirm";
import FormField from "@/components/ui/FormField";
import ImagePicker from "@/components/ui/ImagePicker";
import VideoPicker from "@/components/ui/VideoPicker";
import { inputClass, textareaClass } from "@/components/ui/FormStyles";
import { invalidateCoaching } from "@/hooks/useCoaching";
import type { ApiError } from "@/repository/AuthRepository";
import { ExerciseRepository, type Exercise } from "@/repository/CoachingRepository";
import { toOptionalNumber } from "@/utils/formRules";
import { validateImage, validateVideo } from "@/utils/imageFile";
import MeasureField from "@/components/ui/MeasureField";
import { hasMultipleMeasures, measureOf, validateMeasure, type Measure } from "@/utils/exerciseMeasure";

type Mode = "view" | "edit" | "delete";
type EditValues = {
  name: string;
  description: string;
  measure: Measure;
  value: string;
  image: File | null;
  video: File | null;
};

const toDefaults = (e: Exercise): EditValues => ({
  name: e.exercise_name,
  description: e.exercise_description,
  ...measureOf(e),
  image: null,
  video: null,
});

export default function ExerciseCard({
  exercise,
  index,
  showTrainingBadge = false,
}: {
  exercise: Exercise;
  index?: number;
  showTrainingBadge?: boolean;
}) {
  const { t } = useTranslation();
  const tr = (m?: string) => (m ? t(m, { defaultValue: m }) : undefined);

  const queryClient = useQueryClient();
  const [mode, setMode] = useState<Mode>("view");
  const [playing, setPlaying] = useState(false);
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const [removeImage, setRemoveImage] = useState(false);
  const [removeVideo, setRemoveVideo] = useState(false);

  const {
    control,
    register,
    handleSubmit,
    reset,
    setValue,
    clearErrors,
    formState: { errors },
  } = useForm<EditValues>({ defaultValues: toDefaults(exercise) });

  const update = useMutation<unknown, ApiError, EditValues>({
    mutationFn: (v) => {
      const n = toOptionalNumber(v.value);
      return ExerciseRepository.update(exercise.id, {
        name: v.name.trim(),
        description: v.description.trim(),
        repetition: v.measure === "repetition" ? n : undefined,
        countdown_seconds: v.measure === "countdown" ? n : undefined,
        distance: v.measure === "distance" ? n : undefined,
        image: v.image,
        video: v.video,
        removeImage: removeImage && !v.image,
        removeVideo: removeVideo && !v.video,
      });
    },
    onSuccess: async () => {
      await invalidateCoaching(queryClient);
      setMode("view");
    },
  });

  const remove = useMutation<unknown, ApiError, void>({
    mutationFn: () => ExerciseRepository.remove(exercise.id),
    onSuccess: () => invalidateCoaching(queryClient),
  });

  const src = exercise.exercise_image && failedSrc !== exercise.exercise_image ? exercise.exercise_image : null;

  const stats = [
    { label: "Repetisi", value: exercise.repetition, icon: Repeat },
    { label: "Detik", value: exercise.countdown_seconds, icon: Timer },
    { label: "Jarak (m)", value: exercise.distance, icon: Route },
  ].filter((s) => s.value != null);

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
                currentUrl={exercise.exercise_image}
                optional
                removeCurrent={removeImage}
                onRemoveCurrentChange={setRemoveImage}
                error={tr(fieldState.error?.message)}
                className="h-36"
              />
            )}
          />
          <Controller
            control={control}
            name="video"
            rules={{ validate: (file) => validateVideo(file, false) }}
            render={({ field, fieldState }) => (
              <VideoPicker
                value={field.value}
                onChange={field.onChange}
                currentUrl={exercise.exercise_video}
                optional
                removeCurrent={removeVideo}
                onRemoveCurrentChange={setRemoveVideo}
                error={tr(fieldState.error?.message)}
                className="h-36"
              />
            )}
          />

          <FormField label="Nama Gerakan" error={tr(errors.name?.message)}>
            <input
              type="text"
              aria-invalid={!!errors.name}
              className={inputClass(!!errors.name)}
              {...register("name", { validate: (v) => v.trim() !== "" || "Nama gerakan wajib diisi" })}
            />
          </FormField>

          <FormField label="Deskripsi" error={tr(errors.description?.message)}>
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

          <Controller
            control={control}
            name="measure"
            render={({ field }) => (
              <MeasureField
                compact
                measure={field.value}
                disabled={update.isPending}
                onMeasureChange={(m) => {
                  field.onChange(m);
                  setValue("value", "");
                  clearErrors("value");
                }}
                inputProps={register("value", { validate: (v, all) => validateMeasure(v, all.measure) })}
                error={tr(errors.value?.message)}
              />
            )}
          />

          {hasMultipleMeasures(exercise) && (
            <p className="text-[11px] text-amber-600">
              Gerakan ini memiliki lebih dari satu target. Menyimpan hanya akan mempertahankan target yang dipilih di atas.
            </p>
          )}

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
    <article className="group flex flex-col rounded-3xl bg-white p-4 shadow-sm transition duration-300 hover:-translate-y-1 hover:shadow-xl">
      <div className="relative h-48 overflow-hidden rounded-2xl bg-neutral-900">
        {playing && exercise.exercise_video ? (
          <video
            src={exercise.exercise_video}
            controls
            autoPlay
            onEnded={() => setPlaying(false)}
            className="size-full bg-black object-contain"
          />
        ) : (
          <>
            {src ? (
              <img
                src={src}
                alt={exercise.exercise_name}
                onError={() => setFailedSrc(exercise.exercise_image)}
                className="size-full object-cover transition duration-500 group-hover:scale-105"
              />
            ) : (
              <div className="flex size-full items-center justify-center bg-linear-to-br from-neutral-700 to-black text-white/30">
                <Dumbbell size={36} />
              </div>
            )}

            <div className="pointer-events-none absolute inset-0 bg-linear-to-t from-black/60 via-transparent to-black/20" />

            {index !== undefined && (
              <span className="pointer-events-none absolute bottom-3 left-4 text-4xl font-black leading-none text-white/90 drop-shadow">
                {String(index).padStart(2, "0")}
              </span>
            )}

            {exercise.exercise_video && (
              <button
                type="button"
                onClick={() => setPlaying(true)}
                aria-label={`Putar ${exercise.exercise_name}`}
                className="admin-keep-light absolute inset-0 m-auto flex size-14 items-center justify-center rounded-full bg-white/90 text-black shadow-lg transition duration-300 hover:scale-110 hover:bg-white"
              >
                <Play size={20} className="ml-0.5 fill-current" />
              </button>
            )}
          </>
        )}

        {mode === "view" && (
          <CardActions
            name={exercise.exercise_name}
            onEdit={() => {
              reset(toDefaults(exercise));
              setRemoveImage(false);
              setRemoveVideo(false);
              update.reset();
              setPlaying(false);
              setMode("edit");
            }}
            onDelete={() => {
              remove.reset();
              setPlaying(false);
              setMode("delete");
            }}
          />
        )}
      </div>

      {mode === "delete" ? (
        <DeleteConfirm
          title={`Hapus “${exercise.exercise_name}”?`}
          hint="Gambar dan videonya ikut terhapus, dan tindakan ini tidak dapat dibatalkan."
          pending={remove.isPending}
          error={remove.error?.message}
          onConfirm={() => remove.mutate()}
          onCancel={() => setMode("view")}
        />
      ) : (
        <div className="flex flex-1 flex-col px-1 pt-4">
          {showTrainingBadge && exercise.training && (
            <Link
              to={`/detail-latihan/${exercise.training.id}`}
              className="mb-1.5 inline-block self-start rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-600 hover:bg-slate-200"
            >
              {exercise.training.training_name}
            </Link>
          )}
          <h3 className="truncate text-base font-bold text-slate-900" title={exercise.exercise_name}>
            {exercise.exercise_name}
          </h3>
          <p className="mt-1 line-clamp-2 min-h-8 text-xs text-slate-400">{exercise.exercise_description}</p>

          <div className="mt-auto pt-4">
            {stats.length > 0 ? (
              <div className="grid gap-2" style={{ gridTemplateColumns: `repeat(${stats.length}, minmax(0, 1fr))` }}>
                {stats.map(({ label, value, icon: Icon }) => (
                  <div key={label} className="rounded-2xl bg-linear-to-br from-neutral-800 to-black px-3 py-2.5 text-white">
                    <Icon size={14} className="text-white/50" />
                    <p className="mt-1 text-xl font-bold leading-none">{Number(value)}</p>
                    <p className="mt-1 text-[10px] uppercase tracking-wide text-white/60">{label}</p>
                  </div>
                ))}
              </div>
            ) : (
              <p className="rounded-2xl bg-slate-50 px-3 py-2.5 text-center text-[11px] text-slate-400">
                Belum ada target
              </p>
            )}
          </div>
        </div>
      )}
    </article>
  );
}
