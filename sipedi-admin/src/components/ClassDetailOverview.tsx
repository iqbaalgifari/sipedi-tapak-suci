import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Controller, useForm } from "react-hook-form";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ArrowRight, Plus, Scale, Tag, Trash2, UserMinus, Users } from "lucide-react";
import Avatar from "@/components/ui/Avatar";
import Breadcrumb from "@/components/ui/Breadcrumb";
import DetailHero from "@/components/ui/DetailHero";
import EmptyCard from "@/components/ui/EmptyCard";
import FormField from "@/components/ui/FormField";
import ImagePicker from "@/components/ui/ImagePicker";
import { DetailError, DetailSkeleton } from "@/components/ui/PageState";
import { inputClass, primaryButton } from "@/components/ui/FormStyles";
import { invalidateCoaching, useClassDetail } from "@/hooks/useCoaching";
import type { ApiError } from "@/repository/AuthRepository";
import {
  AGE_GROUPS,
  AgeGroupRepository,
  ClassRepository,
} from "@/repository/CoachingRepository";
import { validateImage } from "@/utils/imageFile";

type AddAgeGroupForm = {
  age_group_name: string;
  image: File | null;
};

export default function ClassDetailOverview() {
  const { classId = "" } = useParams();
  const queryClient = useQueryClient();
  const { data: cls, isPending, isError, error, refetch } = useClassDetail(classId);

  const [showAddAgeGroup, setShowAddAgeGroup] = useState(false);

  const {
    control,
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<AddAgeGroupForm>({ defaultValues: { age_group_name: "", image: null } });

  const createAgeGroup = useMutation<unknown, ApiError, AddAgeGroupForm>({
    mutationFn: (v) =>
      AgeGroupRepository.create(classId, {
        age_group_name: v.age_group_name,
        image: v.image,
      }),
    onSuccess: async () => {
      await invalidateCoaching(queryClient);
      reset();
      setShowAddAgeGroup(false);
    },
  });

  const removeMember = useMutation<unknown, ApiError, string>({
    mutationFn: (userId) => ClassRepository.removeMember(classId, userId),
    onSuccess: () => invalidateCoaching(queryClient),
  });

  const deleteAgeGroup = useMutation<unknown, ApiError, string>({
    mutationFn: (ageGroupId) => AgeGroupRepository.remove(ageGroupId),
    onSuccess: () => invalidateCoaching(queryClient),
  });

  if (isPending) return <DetailSkeleton />;
  if (isError || !cls) {
    return (
      <DetailError
        error={error}
        notFound="Kelas tidak ditemukan."
        backTo="/daftar-kelas"
        backLabel="Kembali ke daftar kelas"
        onRetry={refetch}
      />
    );
  }

  const existingAgeGroupNames = new Set((cls.age_groups ?? []).map((ag) => ag.age_group_name));
  const availableOptions = AGE_GROUPS.filter((name) => !existingAgeGroupNames.has(name));

  const ageGroups = cls.age_groups ?? [];
  const members = cls.members ?? [];
  const isTanding = cls.class_type === "Tanding";

  return (
    <div className="flex flex-col gap-6">
      <Breadcrumb
        items={[
          { label: "Kelas", to: "/daftar-kelas" },
          { label: cls.class_name },
        ]}
      />

      <DetailHero
        image={cls.class_image}
        eyebrow={`Kelas ${cls.class_type}`}
        title={cls.class_name}
        stats={[
          `${ageGroups.length} golongan umur`,
          `${members.length} anggota`,
        ]}
      />

      {/* Golongan Umur di Kelas Ini */}
      <section className="rounded-3xl bg-white p-6 shadow-sm sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Golongan Umur dalam Kelas Ini</h2>
            <p className="text-xs text-slate-400">
              {isTanding
                ? "Pilih golongan umur (Pra Usia Dini – Master), kelola kelas berat badan di dalamnya, lalu daftarkan atlet."
                : "Pilih golongan umur (Pra Usia Dini – Master), kelola kategori TGR (Tunggal, Ganda, Regu) di dalamnya, lalu daftarkan atlet."}
            </p>
          </div>
          {availableOptions.length > 0 && (
            <button
              type="button"
              onClick={() => {
                createAgeGroup.reset();
                reset({ age_group_name: availableOptions[0], image: null });
                setShowAddAgeGroup((v) => !v);
              }}
              className={primaryButton}
            >
              <Plus size={16} />
              {showAddAgeGroup ? "Tutup Form" : "Tambah Golongan Umur"}
            </button>
          )}
        </div>

        {showAddAgeGroup && (
          <form
            onSubmit={handleSubmit((v) => createAgeGroup.mutate(v))}
            className="mt-5 grid gap-4 rounded-2xl border border-slate-200 bg-slate-50 p-5 sm:grid-cols-[12rem_minmax(0,1fr)]"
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
                  className="h-32"
                />
              )}
            />
            <div className="flex flex-col gap-3">
              <FormField label="Golongan Umur" error={errors.age_group_name?.message}>
                <select
                  className={inputClass(!!errors.age_group_name)}
                  {...register("age_group_name", { required: "Pilih golongan umur" })}
                >
                  {availableOptions.map((name) => (
                    <option key={name} value={name}>
                      {name}
                    </option>
                  ))}
                </select>
              </FormField>

              {createAgeGroup.error && (
                <p className="text-xs text-red-500">{createAgeGroup.error.message}</p>
              )}

              <div className="flex items-center gap-3">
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

        {ageGroups.length === 0 ? (
          <div className="mt-6">
            <EmptyCard
              icon={<Tag size={28} />}
              title="Belum ada golongan umur di kelas ini."
              hint={
                isTanding
                  ? "Tambahkan golongan umur untuk mengatur kelas berat badan dan mendaftarkan atlet."
                  : "Tambahkan golongan umur untuk mengatur kategori TGR (Tunggal/Ganda/Regu) dan mendaftarkan atlet."
              }
            />
          </div>
        ) : (
          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {ageGroups.map((ag) => (
              <article
                key={ag.id}
                className="group flex flex-col justify-between rounded-2xl border border-slate-200 p-4 transition hover:border-slate-300 hover:shadow-md"
              >
                <div className="flex items-center gap-3">
                  <Avatar image={ag.age_group_image} name={ag.age_group_name} className="size-12 rounded-xl" />
                  <div className="min-w-0 flex-1">
                    <Link
                      to={`/detail-golongan-umur/${ag.id}`}
                      className="block truncate text-sm font-semibold text-slate-900 hover:underline"
                    >
                      {ag.age_group_name}
                    </Link>
                    <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-slate-400">
                      <span className="inline-flex items-center gap-1">
                        {isTanding ? <Scale size={12} /> : <Tag size={12} />}
                        {isTanding
                          ? `${Number(ag.weightClassCount ?? ag.weight_classes?.length ?? 0)} kelas berat`
                          : `${Number(ag.seniCategoryCount ?? ag.seni_categories?.length ?? 0)} kategori TGR`}
                      </span>
                      <span>· {Number(ag.memberCount ?? 0)} anggota</span>
                    </div>
                  </div>
                  <button
                    type="button"
                    title="Hapus golongan umur"
                    disabled={deleteAgeGroup.isPending}
                    onClick={() => {
                      if (window.confirm(`Hapus golongan umur "${ag.age_group_name}"?`)) {
                        deleteAgeGroup.mutate(ag.id);
                      }
                    }}
                    className="rounded-lg p-2 text-slate-400 hover:bg-red-50 hover:text-red-500"
                  >
                    <Trash2 size={15} />
                  </button>
                </div>

                <Link
                  to={`/detail-golongan-umur/${ag.id}`}
                  className="mt-4 inline-flex items-center justify-between rounded-xl bg-slate-100 px-3 py-2 text-xs font-medium text-slate-700 transition group-hover:bg-black group-hover:text-white"
                >
                  <span>{isTanding ? "Kelola Berat Badan & Anggota" : "Kelola Kategori TGR & Anggota"}</span>
                  <ArrowRight size={14} />
                </Link>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* Semua Anggota Kelas */}
      <section className="rounded-3xl bg-white p-6 shadow-sm sm:p-8">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Semua Anggota Kelas</h2>
            <p className="text-xs text-slate-400">
              Setiap pengguna dapat masuk maksimal 1 golongan umur di dalam kelas ini.
            </p>
          </div>
          <span className="rounded-full bg-slate-100 px-3 py-1 text-xs text-slate-600">
            {members.length} anggota
          </span>
        </div>

        {members.length === 0 ? (
          <div className="mt-6 flex flex-col items-center py-8 text-center">
            <Users size={30} className="text-slate-300" />
            <p className="mt-2 text-sm text-slate-500">Belum ada anggota di kelas ini.</p>
            <p className="text-xs text-slate-400">Buka salah satu golongan umur di atas untuk mendaftarkan atlet.</p>
          </div>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-140 text-left text-xs">
              <thead className="text-slate-400">
                <tr>
                  <th className="py-2 font-normal">Pengguna</th>
                  <th className="py-2 font-normal">Email</th>
                  <th className="py-2 font-normal">Golongan Umur</th>
                  <th className="py-2 font-normal">{isTanding ? "Kelas Berat Badan" : "Kategori TGR"}</th>
                  <th className="py-2 font-normal">Status Akun</th>
                  <th className="py-2 text-right font-normal">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {members.map((m) => (
                  <tr key={m.id} className="border-t border-slate-100">
                    <td className="py-3 pr-3">
                      <div className="flex items-center gap-3">
                        <Avatar image={m.image} name={m.username ?? "?"} className="size-9 rounded-full" />
                        <Link
                          to={`/detail-pengguna/${m.user_id}`}
                          className="font-medium text-slate-900 hover:underline"
                        >
                          {m.username ?? "Pengguna"}
                        </Link>
                      </div>
                    </td>
                    <td className="py-3 pr-3 text-slate-500">{m.email ?? "–"}</td>
                    <td className="py-3 pr-3">
                      <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-medium text-slate-700">
                        {m.age_group_name}
                      </span>
                    </td>
                    <td className="py-3 pr-3">
                      {m.weight_class_name ? (
                        <span className="rounded-full bg-teal-50 px-2.5 py-1 text-[11px] font-medium text-teal-700">
                          {m.weight_class_name} ({m.min_weight_kg}–{m.max_weight_kg} kg)
                        </span>
                      ) : m.seni_category_name ? (
                        <span className="rounded-full bg-amber-50 px-2.5 py-1 text-[11px] font-medium text-amber-700">
                          {m.seni_category_name}
                        </span>
                      ) : (
                        <span className="text-slate-400">–</span>
                      )}
                    </td>
                    <td className="py-3 pr-3">
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${
                          m.activation_status === "Active"
                            ? "bg-teal-50 text-teal-700"
                            : "bg-rose-50 text-rose-600"
                        }`}
                      >
                        {m.activation_status === "Active" ? "Aktif" : "Nonaktif"}
                      </span>
                    </td>
                    <td className="py-3 text-right">
                      <button
                        type="button"
                        disabled={removeMember.isPending}
                        onClick={() => {
                          if (window.confirm(`Keluarkan ${m.username ?? "pengguna ini"} dari kelas?`)) {
                            removeMember.mutate(m.user_id);
                          }
                        }}
                        className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs text-rose-600 hover:bg-rose-50"
                      >
                        <UserMinus size={14} />
                        Keluarkan
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
