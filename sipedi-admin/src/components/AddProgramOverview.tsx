import { useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useForm } from "react-hook-form";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import Breadcrumb from "@/components/ui/Breadcrumb";
import FormField from "@/components/ui/FormField";
import { inputClass, primaryButton, textareaClass } from "@/components/ui/FormStyles";
import { invalidateCoaching, useClassDetail, useClasses } from "@/hooks/useCoaching";
import type { ApiError } from "@/repository/AuthRepository";
import { ProgramRepository, type PeriodType } from "@/repository/CoachingRepository";

const todayYmd = () => {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
};

const computeDefaultEndDate = (startDate: string, periodType: PeriodType): string => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(startDate)) return startDate;
  const [y, m, d] = startDate.split("-").map(Number);
  if (periodType === "Daily") return startDate;
  if (periodType === "Weekly") {
    const dt = new Date(Date.UTC(y, m - 1, d + 6));
    return dt.toISOString().slice(0, 10);
  }
  const lastDay = new Date(Date.UTC(y, m, 0));
  return lastDay.toISOString().slice(0, 10);
};

type FormValues = {
  program_name: string;
  program_description: string;
  is_public: boolean;
  class_id: string;
  age_group_id: string;
  weight_class_id: string;
  seni_category_id: string;
  period_type: PeriodType;
  start_date: string;
  end_date: string;
};

export default function AddProgramOverview() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const { data: classesRes, isPending: loadingClasses } = useClasses({ page: 1, limit: 100 });
  const classes = classesRes?.data ?? [];

  const today = todayYmd();
  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors },
  } = useForm<FormValues>({
    defaultValues: {
      program_name: "",
      program_description: "",
      is_public: false,
      class_id: "",
      age_group_id: "",
      weight_class_id: "",
      seni_category_id: "",
      period_type: "Weekly",
      start_date: today,
      end_date: computeDefaultEndDate(today, "Weekly"),
    },
  });

  const isPublic = watch("is_public");
  const selectedClassId = watch("class_id");
  const selectedAgeGroupId = watch("age_group_id");
  const periodType = watch("period_type");
  const startDate = watch("start_date");

  const { data: classDetail } = useClassDetail(selectedClassId || undefined);
  const selectedClassType = classes.find((c) => c.id === selectedClassId)?.class_type ?? classDetail?.class_type;
  const isTanding = selectedClassType === "Tanding";
  const ageGroups = classDetail?.age_groups ?? [];
  const selectedAgeGroup = ageGroups.find((ag) => ag.id === selectedAgeGroupId);
  const weightClasses = selectedAgeGroup?.weight_classes ?? [];
  const seniCategories = selectedAgeGroup?.seni_categories ?? [];

  useEffect(() => {
    setValue("end_date", computeDefaultEndDate(startDate, periodType));
  }, [startDate, periodType, setValue]);

  const mutation = useMutation<{ data?: { id: string } }, ApiError, FormValues>({
    mutationFn: (v) =>
      ProgramRepository.create({
        program_name: v.program_name.trim(),
        program_description: v.program_description.trim() || undefined,
        is_public: v.is_public,
        class_id: v.class_id || null,
        age_group_id: v.class_id && v.age_group_id ? v.age_group_id : null,
        weight_class_id: v.class_id && isTanding && v.age_group_id && v.weight_class_id ? v.weight_class_id : null,
        seni_category_id: v.class_id && !isTanding && v.age_group_id && v.seni_category_id ? v.seni_category_id : null,
        period_type: v.period_type,
        start_date: v.start_date,
        end_date: v.end_date,
      }),
    onSuccess: async (res) => {
      await invalidateCoaching(queryClient);
      const id = res?.data?.id;
      navigate(id ? `/detail-jurnal/${id}` : "/jurnal-kepelatihan");
    },
  });

  return (
    <div className="flex flex-col gap-6">
      <section className="rounded-3xl bg-white p-6 shadow-sm sm:p-8">
        <Breadcrumb
          items={[
            { label: "Jurnal Kepelatihan", to: "/jurnal-kepelatihan" },
            { label: "Tambah Jurnal" },
          ]}
        />
        <h1 className="mt-3 text-base font-semibold text-slate-900">Buat Jurnal Kepelatihan</h1>
        <p className="text-xs text-slate-400">
          Tentukan kelas, golongan umur (opsional), kelas berat badan (Tanding) atau kategori TGR (Seni), dan periode jurnal kepelatihan.
        </p>
      </section>

      <form
        onSubmit={handleSubmit((v) => mutation.mutate(v))}
        noValidate
        className="rounded-3xl bg-white p-6 shadow-sm sm:p-8"
      >
        <div className="grid max-w-2xl gap-5 sm:grid-cols-2">
          <FormField label="Judul Jurnal Kepelatihan" error={errors.program_name?.message} className="sm:col-span-2">
            <input
              type="text"
              placeholder="mis. Jurnal Latihan Kejurda Minggu ke-1"
              aria-invalid={!!errors.program_name}
              className={inputClass(!!errors.program_name)}
              {...register("program_name", {
                validate: (v) => v.trim() !== "" || "Judul jurnal wajib diisi",
              })}
            />
          </FormField>

          <label className="sm:col-span-2 flex items-start gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-4 cursor-pointer">
            <input
              type="checkbox"
              className="mt-0.5 size-4 rounded border-slate-300"
              {...register("is_public")}
            />
            <div>
              <p className="text-sm font-semibold text-slate-900">Jurnal Umum (terbuka untuk siapa pun)</p>
              <p className="text-xs text-slate-500">
                Jika diaktifkan, jurnal ini bisa diikuti (enroll) secara mandiri oleh pesilat Tapak Suci mana pun, tanpa terikat keanggotaan kelas. Pemilihan kelas di bawah menjadi opsional.
              </p>
            </div>
          </label>

          <FormField
            label={isPublic ? "Kelas Tujuan (Opsional)" : "Kelas Tujuan"}
            error={errors.class_id?.message}
            className="sm:col-span-2"
          >
            <select
              disabled={loadingClasses}
              className={inputClass(!!errors.class_id)}
              {...register("class_id", {
                validate: (v) => isPublic || v.trim() !== "" || "Pilih kelas terlebih dahulu",
                onChange: () => {
                  setValue("age_group_id", "");
                  setValue("weight_class_id", "");
                  setValue("seni_category_id", "");
                },
              })}
            >
              <option value="">{isPublic ? "-- Tanpa Kelas (Umum) --" : "-- Pilih Kelas --"}</option>
              {classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.class_name} ({c.class_type})
                </option>
              ))}
            </select>
          </FormField>

          <FormField label="Golongan Umur (Opsional)">
            <select
              disabled={!selectedClassId}
              className={inputClass(false)}
              {...register("age_group_id", {
                onChange: () => {
                  setValue("weight_class_id", "");
                  setValue("seni_category_id", "");
                },
              })}
            >
              <option value="">Semua Golongan Umur di Kelas Ini</option>
              {ageGroups.map((ag) => (
                <option key={ag.id} value={ag.id}>
                  {ag.age_group_name}
                </option>
              ))}
            </select>
          </FormField>

          {!selectedClassId || isTanding ? (
            <FormField label="Kelas Berat Badan (Opsional)">
              <select
                disabled={!selectedAgeGroupId || weightClasses.length === 0}
                className={inputClass(false)}
                {...register("weight_class_id")}
              >
                <option value="">
                  {!selectedAgeGroupId
                    ? "Pilih golongan umur dahulu"
                    : weightClasses.length === 0
                      ? "Belum ada kelas berat badan"
                      : "Semua Kelas Berat Badan"}
                </option>
                {weightClasses.map((wc) => (
                  <option key={wc.id} value={wc.id}>
                    {wc.weight_class_name} ({wc.min_weight_kg}–{wc.max_weight_kg} kg)
                  </option>
                ))}
              </select>
            </FormField>
          ) : (
            <FormField label="Kategori TGR (Opsional)">
              <select
                disabled={!selectedAgeGroupId || seniCategories.length === 0}
                className={inputClass(false)}
                {...register("seni_category_id")}
              >
                <option value="">
                  {!selectedAgeGroupId
                    ? "Pilih golongan umur dahulu"
                    : seniCategories.length === 0
                      ? "Belum ada kategori TGR"
                      : "Semua Kategori TGR (Tunggal/Ganda/Regu)"}
                </option>
                {seniCategories.map((sc) => (
                  <option key={sc.id} value={sc.id}>
                    {sc.category_name}
                  </option>
                ))}
              </select>
            </FormField>
          )}

          <FormField label="Jenis Periode" className="sm:col-span-2">
            <select className={inputClass(false)} {...register("period_type")}>
              <option value="Daily">Harian</option>
              <option value="Weekly">Mingguan</option>
              <option value="Monthly">Bulanan</option>
            </select>
          </FormField>

          <FormField label="Tanggal Mulai" error={errors.start_date?.message}>
            <input
              type="date"
              className={inputClass(!!errors.start_date)}
              {...register("start_date", { required: "Tanggal mulai wajib diisi" })}
            />
          </FormField>

          <FormField label="Tanggal Selesai" error={errors.end_date?.message}>
            <input
              type="date"
              readOnly={periodType === "Daily"}
              className={inputClass(!!errors.end_date)}
              {...register("end_date", {
                required: "Tanggal selesai wajib diisi",
                validate: (v) => v >= startDate || "Tanggal selesai harus >= tanggal mulai",
              })}
            />
          </FormField>

          <FormField label="Ringkasan / Tujuan Jurnal (Opsional)" className="sm:col-span-2">
            <textarea
              rows={3}
              placeholder="Catatan tujuan umum atau target capaian dalam jurnal ini..."
              className={textareaClass(false)}
              {...register("program_description")}
            />
          </FormField>
        </div>

        {mutation.error && <p className="mt-4 text-sm text-red-500">{mutation.error.message}</p>}

        <div className="mt-6 flex items-center gap-4">
          <button type="submit" disabled={mutation.isPending} className={primaryButton}>
            {mutation.isPending ? "Menyimpan..." : "Buat & Lanjut Isi Jurnal"}
          </button>
          <Link to="/jurnal-kepelatihan" className="text-sm text-slate-500 hover:text-slate-800">
            Batal
          </Link>
        </div>
      </form>
    </div>
  );
}
