import { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { Controller, useFieldArray, useForm } from "react-hook-form";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Plus, Trash2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import Breadcrumb from "@/components/ui/Breadcrumb";
import FormField from "@/components/ui/FormField";
import ImagePicker from "@/components/ui/ImagePicker";
import VideoPicker from "@/components/ui/VideoPicker";
import MeasureField from "@/components/ui/MeasureField";
import { inputClass, primaryButton, secondaryButton, textareaClass } from "@/components/ui/FormStyles";
import { invalidateCoaching, useTrainings } from "@/hooks/useCoaching";
import type { ApiError } from "@/repository/AuthRepository";
import { ExerciseRepository } from "@/repository/CoachingRepository";
import { toOptionalNumber } from "@/utils/formRules";
import { MAX_TOTAL_SIZE, toMB, validateImage, validateVideo } from "@/utils/imageFile";
import { validateMeasure, type Measure } from "@/utils/exerciseMeasure";

const MAX_ROWS = 10;

type Row = {
  name: string;
  description: string;
  measure: Measure;
  value: string;
  image: File | null;
  video: File | null;
};
type FormValues = { trainingId: string; rows: Row[] };

const emptyRow = (): Row => ({
  name: "",
  description: "",
  measure: "repetition",
  value: "",
  image: null,
  video: null,
});

const AddExerciseOverview = () => {
  const { t } = useTranslation();
  const tr = (m?: string) => (m ? t(m, { defaultValue: m }) : undefined);

  const [searchParams] = useSearchParams();
  const initialTrainingId = searchParams.get("trainingId") ?? "";
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const { data: trainingsRes, isPending: loadingTrainings } = useTrainings({ page: 1, limit: 200 });
  const trainings = trainingsRes?.data ?? [];

  const [progress, setProgress] = useState<number | null>(null);
  const [submitError, setSubmitError] = useState("");

  const {
    control,
    register,
    handleSubmit,
    setValue,
    clearErrors,
    watch,
    formState: { errors },
  } = useForm<FormValues>({
    defaultValues: { trainingId: initialTrainingId, rows: [emptyRow()] },
  });

  useEffect(() => {
    if (initialTrainingId) setValue("trainingId", initialTrainingId);
  }, [initialTrainingId, setValue]);

  const selectedTrainingId = watch("trainingId");
  const { fields, append, remove } = useFieldArray({ control, name: "rows" });

  const mutation = useMutation<unknown, ApiError, FormValues>({
    mutationFn: ({ trainingId, rows }) =>
      ExerciseRepository.create(
        trainingId,
        rows.map((r) => {
          const n = toOptionalNumber(r.value);
          return {
            name: r.name.trim(),
            description: r.description.trim(),
            repetition: r.measure === "repetition" ? n : undefined,
            countdown: r.measure === "countdown" ? n : undefined,
            distance: r.measure === "distance" ? n : undefined,
            image: r.image,
            video: r.video,
          };
        }),
        setProgress
      ),
    onMutate: () => setProgress(0),
    onSuccess: async (_data, vars) => {
      await invalidateCoaching(queryClient);
      navigate(`/detail-latihan/${vars.trainingId}`);
    },
    onError: () => setProgress(null),
  });

  const onSubmit = (values: FormValues) => {
    setSubmitError("");
    if (!values.trainingId) {
      setSubmitError("Pilih latihan tujuan terlebih dahulu.");
      return;
    }
    const total = values.rows.reduce((sum, r) => sum + (r.image?.size ?? 0) + (r.video?.size ?? 0), 0);
    if (total > MAX_TOTAL_SIZE) {
      setSubmitError(`Total ukuran file ${toMB(total)}, sedangkan batas maksimalnya ${toMB(MAX_TOTAL_SIZE)} per simpan.`);
      return;
    }
    mutation.mutate(values);
  };

  const backTo = selectedTrainingId ? `/detail-latihan/${selectedTrainingId}` : "/gerakan";

  return (
    <div className="flex flex-col gap-6">
      <section className="rounded-3xl bg-white p-6 shadow-sm sm:p-8">
        <Breadcrumb
          items={[
            { label: "Latihan", to: "/daftar-latihan" },
            { label: "Gerakan", to: "/gerakan" },
            { label: "Tambah Gerakan" },
          ]}
        />
        <h1 className="mt-3 text-base font-semibold text-slate-900">Tambah Gerakan</h1>
        <p className="text-xs text-slate-400">
          Tambahkan satu atau beberapa gerakan (maksimal {MAX_ROWS} sekaligus) ke dalam latihan terpilih.
        </p>

        <div className="mt-4 max-w-md">
          <FormField label="Latihan Tujuan" error={errors.trainingId?.message}>
            <select
              disabled={loadingTrainings}
              className={inputClass(!!errors.trainingId)}
              {...register("trainingId", { required: "Pilih latihan tujuan" })}
            >
              <option value="">-- Pilih Latihan --</option>
              {trainings.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.training_name}
                </option>
              ))}
            </select>
          </FormField>
        </div>
      </section>

      <form onSubmit={handleSubmit(onSubmit)} noValidate className="flex flex-col gap-6">
        {fields.map((field, index) => {
          const rowErrors = errors.rows?.[index];

          return (
            <section key={field.id} className="rounded-3xl bg-white p-6 shadow-sm sm:p-8">
              <div className="mb-4 flex items-center justify-between">
                <p className="text-sm font-semibold text-slate-900">Gerakan #{index + 1}</p>
                {fields.length > 1 && (
                  <button
                    type="button"
                    onClick={() => remove(index)}
                    aria-label={`Hapus gerakan ${index + 1}`}
                    className="flex size-9 items-center justify-center rounded-full text-slate-400 transition hover:bg-red-50 hover:text-red-500"
                  >
                    <Trash2 size={16} />
                  </button>
                )}
              </div>

              <div className="grid gap-5 sm:grid-cols-[18rem_minmax(0,1fr)]">
                <div className="flex flex-col gap-4">
                  <Controller
                    control={control}
                    name={`rows.${index}.image`}
                    rules={{ validate: (file) => validateImage(file, false) }}
                    render={({ field: f, fieldState }) => (
                      <ImagePicker optional value={f.value} onChange={f.onChange} error={tr(fieldState.error?.message)} className="h-40" />
                    )}
                  />
                  <Controller
                    control={control}
                    name={`rows.${index}.video`}
                    rules={{ validate: (file) => validateVideo(file, false) }}
                    render={({ field: f, fieldState }) => (
                      <VideoPicker optional value={f.value} onChange={f.onChange} error={tr(fieldState.error?.message)} className="h-40" />
                    )}
                  />
                </div>

                <div className="flex flex-col gap-4">
                  <FormField label="Nama Gerakan" error={rowErrors?.name?.message}>
                    <input
                      type="text"
                      placeholder="mis. Pukulan Lurus Depan"
                      aria-invalid={!!rowErrors?.name}
                      className={inputClass(!!rowErrors?.name)}
                      {...register(`rows.${index}.name`, { validate: (v) => v.trim() !== "" || "Nama gerakan wajib diisi" })}
                    />
                  </FormField>

                  <FormField label="Deskripsi Gerakan" error={rowErrors?.description?.message}>
                    <textarea
                      rows={4}
                      placeholder="Jelaskan teknik dan langkah pelaksanaan gerakan..."
                      aria-invalid={!!rowErrors?.description}
                      className={textareaClass(!!rowErrors?.description)}
                      {...register(`rows.${index}.description`, {
                        validate: (v) => v.trim() !== "" || "Deskripsi wajib diisi",
                        maxLength: { value: 255, message: "Deskripsi maksimal 255 karakter" },
                      })}
                    />
                  </FormField>

                  <Controller
                    control={control}
                    name={`rows.${index}.measure`}
                    render={({ field: f }) => (
                      <MeasureField
                        measure={f.value}
                        disabled={mutation.isPending}
                        onMeasureChange={(m) => {
                          f.onChange(m);
                          setValue(`rows.${index}.value`, "");
                          clearErrors(`rows.${index}.value`);
                        }}
                        inputProps={register(`rows.${index}.value`, {
                          validate: (v, all) => validateMeasure(v, all.rows[index].measure),
                        })}
                        error={tr(rowErrors?.value?.message)}
                      />
                    )}
                  />
                </div>
              </div>
            </section>
          );
        })}

        <section className="flex flex-wrap items-center gap-3 rounded-3xl bg-white px-6 py-4 shadow-sm">
          <button
            type="button"
            onClick={() => append(emptyRow())}
            disabled={fields.length >= MAX_ROWS || mutation.isPending}
            className={secondaryButton}
          >
            <Plus size={16} />
            Tambah baris lain
          </button>

          <div className="ml-auto flex items-center gap-4">
            <Link to={backTo} className="text-sm text-slate-500 hover:text-slate-800">
              Batal
            </Link>
            <button type="submit" disabled={mutation.isPending} className={primaryButton}>
              {mutation.isPending
                ? "Menyimpan..."
                : fields.length > 1
                  ? `Simpan ${fields.length} Gerakan`
                  : "Simpan Gerakan"}
            </button>
          </div>

          {mutation.isPending && progress !== null && (
            <div className="w-full">
              <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                <div className="h-full rounded-full bg-black transition-all" style={{ width: `${progress}%` }} />
              </div>
              <p className="mt-2 text-xs text-slate-500">
                {progress < 100
                  ? `Mengunggah file... ${progress}%`
                  : "File diterima server dan sedang diproses. Mohon tunggu sebentar..."}
              </p>
            </div>
          )}

          {(submitError || mutation.error) && (
            <p role="alert" className="w-full text-sm text-red-500">{submitError || mutation.error?.message}</p>
          )}
        </section>
      </form>
    </div>
  );
};

export default AddExerciseOverview;
