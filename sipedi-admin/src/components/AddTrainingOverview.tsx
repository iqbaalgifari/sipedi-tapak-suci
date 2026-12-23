import { Link, useNavigate } from "react-router-dom";
import { Controller, useFieldArray, useForm } from "react-hook-form";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Plus, Trash2 } from "lucide-react";
import Breadcrumb from "@/components/ui/Breadcrumb";
import FormField from "@/components/ui/FormField";
import ImagePicker from "@/components/ui/ImagePicker";
import { inputClass, primaryButton, secondaryButton, textareaClass } from "@/components/ui/FormStyles";
import { invalidateCoaching, useTrainings } from "@/hooks/useCoaching";
import type { ApiError } from "@/repository/AuthRepository";
import { TrainingRepository } from "@/repository/CoachingRepository";
import { MAX_ESTIMATED_MINUTES, validateEstimatedMinutes } from "@/utils/estimatedTime";
import { validateImage } from "@/utils/imageFile";

const MAX_ROWS = 10;

type Row = { name: string; description: string; estimated_minutes: string; image: File | null };
type FormValues = { rows: Row[] };

const emptyRow = (): Row => ({ name: "", description: "", estimated_minutes: "", image: null });

const AddTrainingOverview = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { data: trainingsData } = useTrainings({ page: 1, limit: 200 });

  const {
    control,
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<FormValues>({ defaultValues: { rows: [emptyRow()] } });

  const { fields, append, remove } = useFieldArray({ control, name: "rows" });

  const mutation = useMutation<unknown, ApiError, Row[]>({
    mutationFn: (rows) =>
      TrainingRepository.create(
        rows.map((r) => ({
          name: r.name.trim(),
          description: r.description.trim(),
          estimated_minutes: Number(r.estimated_minutes),
          image: r.image as File,
        }))
      ),
    onSuccess: async () => {
      await invalidateCoaching(queryClient);
      navigate("/daftar-latihan");
    },
  });

  const existing = new Set((trainingsData?.data ?? []).map((tn) => tn.training_name.trim().toLowerCase()));

  return (
    <div className="flex flex-col gap-6">
      <section className="rounded-3xl bg-white p-6 shadow-sm sm:p-8">
        <Breadcrumb
          items={[
            { label: "Latihan", to: "/daftar-latihan" },
            { label: "Tambah Latihan" },
          ]}
        />
        <h1 className="mt-3 text-base font-semibold text-slate-900">Tambah Latihan Baru</h1>
        <p className="text-xs text-slate-400">
          Tambahkan satu atau beberapa materi latihan sekaligus (maksimal {MAX_ROWS}).
        </p>
      </section>

      <form onSubmit={handleSubmit((values) => mutation.mutate(values.rows))} noValidate className="flex flex-col gap-6">
        {fields.map((field, index) => {
          const rowErrors = errors.rows?.[index];

          return (
            <section key={field.id} className="rounded-3xl bg-white p-6 shadow-sm sm:p-8">
              <div className="mb-4 flex items-center justify-between">
                <p className="text-sm font-semibold text-slate-900">Latihan #{index + 1}</p>
                {fields.length > 1 && (
                  <button
                    type="button"
                    onClick={() => remove(index)}
                    aria-label={`Hapus latihan ${index + 1}`}
                    className="flex size-9 items-center justify-center rounded-full text-slate-400 transition hover:bg-red-50 hover:text-red-500"
                  >
                    <Trash2 size={16} />
                  </button>
                )}
              </div>

              <div className="grid gap-5 sm:grid-cols-[16rem_minmax(0,1fr)]">
                <Controller
                  control={control}
                  name={`rows.${index}.image`}
                  rules={{ validate: (file) => validateImage(file, true) }}
                  render={({ field: f, fieldState }) => (
                    <ImagePicker value={f.value} onChange={f.onChange} error={fieldState.error?.message} className="h-44" />
                  )}
                />

                <div className="flex flex-col gap-4">
                  <div className="grid gap-4 sm:grid-cols-2">
                    <FormField label="Nama Latihan" error={rowErrors?.name?.message}>
                      <input
                        type="text"
                        placeholder="mis. Latihan Ketahanan Kuda-Kuda"
                        aria-invalid={!!rowErrors?.name}
                        className={inputClass(!!rowErrors?.name)}
                        {...register(`rows.${index}.name`, {
                          required: "Nama latihan wajib diisi",
                          validate: (value, formValues) => {
                            const key = value.trim().toLowerCase();
                            if (existing.has(key)) return "Latihan dengan nama ini sudah ada";
                            return (
                              formValues.rows.filter((r) => r.name.trim().toLowerCase() === key).length === 1 ||
                              "Nama duplikat dengan baris lain"
                            );
                          },
                        })}
                      />
                    </FormField>

                    <FormField label="Perkiraan Waktu (menit)" error={rowErrors?.estimated_minutes?.message}>
                      <input
                        type="number"
                        inputMode="numeric"
                        min={1}
                        max={MAX_ESTIMATED_MINUTES}
                        step={1}
                        placeholder="mis. 30"
                        aria-invalid={!!rowErrors?.estimated_minutes}
                        className={inputClass(!!rowErrors?.estimated_minutes)}
                        {...register(`rows.${index}.estimated_minutes`, { validate: validateEstimatedMinutes })}
                      />
                    </FormField>
                  </div>

                  <FormField label="Deskripsi Latihan" error={rowErrors?.description?.message}>
                    <textarea
                      rows={4}
                      placeholder="Jelaskan fokus latihan dan tujuan yang ingin dicapai..."
                      aria-invalid={!!rowErrors?.description}
                      className={textareaClass(!!rowErrors?.description)}
                      {...register(`rows.${index}.description`, {
                        validate: (v) => v.trim() !== "" || "Deskripsi wajib diisi",
                        maxLength: { value: 255, message: "Deskripsi maksimal 255 karakter" },
                      })}
                    />
                  </FormField>
                </div>
              </div>
            </section>
          );
        })}

        <section className="flex flex-wrap items-center gap-3 rounded-3xl bg-white px-6 py-4 shadow-sm">
          <button
            type="button"
            onClick={() => append(emptyRow())}
            disabled={fields.length >= MAX_ROWS}
            className={secondaryButton}
          >
            <Plus size={16} />
            Tambah baris lain
          </button>

          <div className="ml-auto flex items-center gap-4">
            <Link to="/daftar-latihan" className="text-sm text-slate-500 hover:text-slate-800">
              Batal
            </Link>
            <button type="submit" disabled={mutation.isPending} className={primaryButton}>
              {mutation.isPending
                ? "Menyimpan..."
                : fields.length > 1
                  ? `Simpan ${fields.length} Latihan`
                  : "Simpan Latihan"}
            </button>
          </div>

          {mutation.error && <p role="alert" className="w-full text-sm text-red-500">{mutation.error.message}</p>}
        </section>
      </form>
    </div>
  );
};

export default AddTrainingOverview;
