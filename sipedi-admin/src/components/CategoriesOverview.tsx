import { useState } from "react";
import { Link } from "react-router-dom";
import { Controller, useForm } from "react-hook-form";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ArrowRight, Plus, Scale, Search, Tag, Trash2 } from "lucide-react";
import Avatar from "@/components/ui/Avatar";
import Breadcrumb from "@/components/ui/Breadcrumb";
import FormField from "@/components/ui/FormField";
import ImagePicker from "@/components/ui/ImagePicker";
import { inputClass, primaryButton } from "@/components/ui/FormStyles";
import { GridSkeleton } from "@/components/ui/PageState";
import { invalidateCoaching, useAgeGroups, useClasses } from "@/hooks/useCoaching";
import type { ApiError } from "@/repository/AuthRepository";
import { AGE_GROUPS, AgeGroupRepository } from "@/repository/CoachingRepository";
import { validateImage } from "@/utils/imageFile";

type AddAgeGroupValues = {
  class_id: string;
  age_group_name: string;
  image: File | null;
};

export default function CategoriesOverview() {
  const queryClient = useQueryClient();
  const [classType, setClassType] = useState<string>("");
  const [searchText, setSearchText] = useState("");
  const [showForm, setShowForm] = useState(false);

  const { data: classesRes } = useClasses({ page: 1, limit: 100 });
  const classes = classesRes?.data ?? [];

  const { data: ageGroups = [], isPending, isError, refetch } = useAgeGroups({
    class_type: classType || undefined,
    search: searchText.trim() || undefined,
  });

  const {
    control,
    register,
    handleSubmit,
    watch,
    setValue,
    reset,
    formState: { errors },
  } = useForm<AddAgeGroupValues>({ defaultValues: { class_id: "", age_group_name: "", image: null } });

  const selectedClassId = watch("class_id");
  const selectedClass = classes.find((c) => c.id === selectedClassId);

  const createAgeGroup = useMutation<unknown, ApiError, AddAgeGroupValues>({
    mutationFn: (v) =>
      AgeGroupRepository.create(v.class_id, {
        age_group_name: v.age_group_name,
        image: v.image,
      }),
    onSuccess: async () => {
      await invalidateCoaching(queryClient);
      reset({ class_id: "", age_group_name: "", image: null });
      setShowForm(false);
    },
  });

  const removeAgeGroup = useMutation<unknown, ApiError, string>({
    mutationFn: (id) => AgeGroupRepository.remove(id),
    onSuccess: () => invalidateCoaching(queryClient),
  });

  return (
    <div className="flex flex-col gap-6">
      <section className="flex flex-col gap-4 rounded-3xl bg-white p-6 shadow-sm sm:p-8">
        <Breadcrumb
          items={[
            { label: "Kelas", to: "/daftar-kelas" },
            { label: "Golongan Umur" },
          ]}
        />

        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-base font-semibold text-slate-900">Semua Golongan Umur</h1>
            <p className="text-xs text-slate-400">
              Kelola golongan umur (Pra Usia Dini – Master) di setiap kelas Tanding & Seni, lalu buka detailnya untuk menambah kelas berat badan (Tanding) atau kategori TGR (Seni) dan anggota.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              createAgeGroup.reset();
              setShowForm((v) => !v);
            }}
            className={primaryButton}
          >
            <Plus size={16} />
            {showForm ? "Tutup Form" : "Tambah Golongan Umur"}
          </button>
        </div>

        {showForm && (
          <form
            onSubmit={handleSubmit((v) => createAgeGroup.mutate(v))}
            className="grid gap-4 rounded-2xl border border-slate-200 bg-slate-50 p-5 sm:grid-cols-[12rem_minmax(0,1fr)]"
          >
            <Controller
              control={control}
              name="image"
              rules={{ validate: (file) => validateImage(file, false) }}
              render={({ field, fieldState }) => (
                <ImagePicker
                  optional
                  value={field.value}
                  onChange={field.onChange}
                  error={fieldState.error?.message}
                  className="h-36"
                />
              )}
            />
            <div className="flex max-w-lg flex-col gap-3">
              <FormField label="Pilih Kelas" error={errors.class_id?.message}>
                <select
                  className={inputClass(!!errors.class_id)}
                  {...register("class_id", {
                    required: "Pilih kelas terlebih dahulu",
                    onChange: (e) => {
                      if (e.target.value && !watch("age_group_name")) {
                        setValue("age_group_name", AGE_GROUPS[0]);
                      }
                    },
                  })}
                >
                  <option value="">-- Pilih Kelas --</option>
                  {classes.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.class_name} ({c.class_type})
                    </option>
                  ))}
                </select>
              </FormField>

              <FormField label="Golongan Umur" error={errors.age_group_name?.message}>
                <select
                  disabled={!selectedClass}
                  className={inputClass(!!errors.age_group_name)}
                  {...register("age_group_name", { required: "Pilih golongan umur" })}
                >
                  <option value="">{selectedClass ? "-- Pilih Golongan Umur --" : "Pilih kelas dulu"}</option>
                  {AGE_GROUPS.map((name) => (
                    <option key={name} value={name}>
                      {name}
                    </option>
                  ))}
                </select>
              </FormField>

              {createAgeGroup.error && <p className="text-xs text-red-500">{createAgeGroup.error.message}</p>}

              <div className="flex gap-3">
                <button
                  type="submit"
                  disabled={createAgeGroup.isPending}
                  className="h-10 rounded-full bg-black px-5 text-xs font-medium text-white hover:bg-neutral-800 disabled:opacity-40"
                >
                  {createAgeGroup.isPending ? "Menyimpan..." : "Simpan Golongan Umur"}
                </button>
              </div>
            </div>
          </form>
        )}

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap gap-2">
            {[
              { value: "", label: "Semua Tipe" },
              { value: "Tanding", label: "Tanding" },
              { value: "Seni", label: "Seni" },
            ].map((tab) => (
              <button
                key={tab.label}
                type="button"
                onClick={() => setClassType(tab.value)}
                className={`rounded-full px-4 py-2 text-xs font-medium transition ${
                  classType === tab.value ? "bg-black text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <label className="relative w-full sm:w-72">
            <span className="sr-only">Cari golongan umur</span>
            <input
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              placeholder="Cari golongan umur..."
              className="h-11 w-full rounded-xl border border-slate-200 bg-white pl-4 pr-10 text-sm outline-none transition focus:border-brand focus:ring-2 focus:ring-brand/20"
            />
            <Search size={16} className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-slate-400" />
          </label>
        </div>
      </section>

      {isPending ? (
        <GridSkeleton count={6} />
      ) : isError ? (
        <div className="rounded-3xl bg-white p-10 text-center shadow-sm">
          <p className="text-sm font-medium text-slate-900">Daftar golongan umur gagal dimuat.</p>
          <button
            type="button"
            onClick={() => refetch()}
            className="mt-4 rounded-full bg-black px-5 py-2 text-xs font-medium text-white hover:bg-neutral-800"
          >
            Coba lagi
          </button>
        </div>
      ) : ageGroups.length === 0 ? (
        <div className="flex flex-col items-center rounded-3xl bg-white p-12 text-center shadow-sm">
          <Tag size={36} className="text-slate-300" />
          <p className="mt-3 text-sm font-medium text-slate-900">Belum ada golongan umur.</p>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {ageGroups.map((ag) => (
            <article
              key={ag.id}
              className="group flex flex-col justify-between rounded-3xl bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <Avatar image={ag.age_group_image} name={ag.age_group_name} className="size-12 rounded-2xl" />
                  <div>
                    <span className="inline-block rounded-full bg-slate-100 px-2.5 py-0.5 text-[10px] font-medium text-slate-600">
                      {ag.class?.class_name ?? "Kelas"} · {ag.class?.class_type}
                    </span>
                    <Link
                      to={`/detail-golongan-umur/${ag.id}`}
                      className="mt-1 block text-base font-semibold text-slate-900 hover:underline"
                    >
                      {ag.age_group_name}
                    </Link>
                    <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-slate-400">
                      <span className="inline-flex items-center gap-1">
                        {ag.class?.class_type === "Seni" ? <Tag size={12} /> : <Scale size={12} />}
                        {ag.class?.class_type === "Seni"
                          ? `${Number(ag.seniCategoryCount ?? ag.seni_categories?.length ?? 0)} kategori TGR`
                          : `${Number(ag.weightClassCount ?? ag.weight_classes?.length ?? 0)} kelas berat`}
                      </span>
                      <span>· {Number(ag.memberCount ?? 0)} anggota</span>
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  title="Hapus golongan umur"
                  disabled={removeAgeGroup.isPending}
                  onClick={() => {
                    if (window.confirm(`Hapus golongan umur "${ag.age_group_name}"?`)) {
                      removeAgeGroup.mutate(ag.id);
                    }
                  }}
                  className="rounded-lg p-2 text-slate-400 hover:bg-red-50 hover:text-red-500"
                >
                  <Trash2 size={15} />
                </button>
              </div>

              <Link
                to={`/detail-golongan-umur/${ag.id}`}
                className="mt-5 inline-flex items-center justify-between rounded-2xl bg-slate-100 px-4 py-2.5 text-xs font-medium text-slate-700 transition group-hover:bg-black group-hover:text-white"
              >
                <span>
                  {ag.class?.class_type === "Seni" ? "Kelola Kategori TGR & Anggota" : "Kelola Kelas Berat & Anggota"}
                </span>
                <ArrowRight size={14} />
              </Link>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
