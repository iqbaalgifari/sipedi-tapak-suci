import { useCallback, useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Controller, useForm } from "react-hook-form";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ArrowRight, Award, Layers, Pencil, Plus, Search, Tag, Trash2, Users } from "lucide-react";
import FormField from "@/components/ui/FormField";
import ImagePicker from "@/components/ui/ImagePicker";
import Pagination from "@/components/ui/Pagination";
import { inputClass, primaryButton, secondaryButton } from "@/components/ui/FormStyles";
import { GridSkeleton } from "@/components/ui/PageState";
import { useDebounce } from "@/hooks/useDebounce";
import { invalidateCoaching, useClasses } from "@/hooks/useCoaching";
import type { ApiError } from "@/repository/AuthRepository";
import { ClassRepository, type ClassType, type CoachingClass } from "@/repository/CoachingRepository";
import { validateImage } from "@/utils/imageFile";

const LIMITS = [9, 18, 36];

type CardMode = "view" | "edit" | "delete";
type EditValues = { class_name: string; class_type: ClassType; image: File | null };

function ClassCard({ cls }: { cls: CoachingClass }) {
  const queryClient = useQueryClient();
  const [mode, setMode] = useState<CardMode>("view");
  const [failedSrc, setFailedSrc] = useState<string | null>(null);

  const {
    control,
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<EditValues>({
    defaultValues: { class_name: cls.class_name, class_type: cls.class_type, image: null },
  });

  const update = useMutation<unknown, ApiError, EditValues>({
    mutationFn: (v) =>
      ClassRepository.update(cls.id, {
        class_name: v.class_name.trim(),
        class_type: v.class_type,
        image: v.image,
      }),
    onSuccess: async () => {
      await invalidateCoaching(queryClient);
      setMode("view");
    },
  });

  const remove = useMutation<unknown, ApiError, void>({
    mutationFn: () => ClassRepository.remove(cls.id),
    onSuccess: () => invalidateCoaching(queryClient),
  });

  const src = cls.class_image && failedSrc !== cls.class_image ? cls.class_image : null;
  const isTanding = cls.class_type === "Tanding";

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
                currentUrl={cls.class_image}
                optional
                error={fieldState.error?.message}
              />
            )}
          />

          <FormField label="Nama Kelas" error={errors.class_name?.message}>
            <input
              type="text"
              className={inputClass(!!errors.class_name)}
              {...register("class_name", { validate: (v) => v.trim() !== "" || "Nama kelas wajib diisi" })}
            />
          </FormField>

          <FormField label="Tipe Kelas">
            <select className={inputClass(false)} {...register("class_type")}>
              <option value="Tanding">Tanding</option>
              <option value="Seni">Seni</option>
            </select>
          </FormField>

          {update.error && <p className="text-xs text-red-500">{update.error.message}</p>}

          <div className="flex items-center gap-3">
            <button
              type="submit"
              disabled={update.isPending}
              className="h-10 rounded-full bg-black px-5 text-xs font-medium text-white hover:bg-neutral-800 disabled:opacity-40"
            >
              {update.isPending ? "Menyimpan..." : "Simpan"}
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
    <article
      className="group relative overflow-hidden rounded-3xl p-4 text-white shadow-sm transition duration-300 hover:-translate-y-1 hover:shadow-xl"
      style={{
        backgroundImage: isTanding
          ? "linear-gradient(to bottom right, var(--admin-tanding-from), var(--admin-tanding-to))"
          : "linear-gradient(to bottom right, var(--admin-seni-from), var(--admin-seni-to))",
      }}
    >
      <div className="pointer-events-none absolute -bottom-16 -right-16 size-48 rounded-full bg-white/10" />
      <Link
        to={`/detail-kelas/${cls.id}`}
        aria-label={`Buka ${cls.class_name}`}
        className="absolute inset-0 z-10 rounded-3xl outline-none focus-visible:ring-2 focus-visible:ring-white"
      />

      <div className="relative flex items-center justify-between">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-black/30 px-3 py-1.5 text-[11px] font-medium backdrop-blur">
          <Award size={12} />
          Kelas {cls.class_type}
        </span>

        <div className="relative z-20 flex gap-2">
          <button
            type="button"
            onClick={() => {
              reset({ class_name: cls.class_name, class_type: cls.class_type, image: null });
              update.reset();
              setMode("edit");
            }}
            aria-label={`Ubah ${cls.class_name}`}
            className="flex size-9 items-center justify-center rounded-full bg-black/30 text-white backdrop-blur transition hover:bg-white hover:text-black"
          >
            <Pencil size={15} />
          </button>
          <button
            type="button"
            onClick={() => {
              remove.reset();
              setMode("delete");
            }}
            aria-label={`Hapus ${cls.class_name}`}
            className="flex size-9 items-center justify-center rounded-full bg-black/30 text-white backdrop-blur transition hover:bg-red-500"
          >
            <Trash2 size={15} />
          </button>
        </div>
      </div>

      <div className="relative mt-4 h-40 overflow-hidden rounded-2xl bg-black/30 ring-1 ring-white/25">
        {src ? (
          <img
            src={src}
            alt={cls.class_name}
            onError={() => setFailedSrc(cls.class_image)}
            className="size-full object-cover transition duration-500 group-hover:scale-105"
          />
        ) : (
          <div className="flex size-full items-center justify-center text-white/40">
            <Layers size={32} />
          </div>
        )}
      </div>

      <div className="relative mt-4">
        <h3 className="truncate text-lg font-bold" title={cls.class_name}>
          {cls.class_name}
        </h3>
        <p className="mt-1 text-xs text-white/70">
          {Number(cls.programCount ?? 0)} program ·{" "}
          {isTanding
            ? `${Number(cls.weightClassCount ?? 0)} kelas berat`
            : `${Number(cls.seniCategoryCount ?? 0)} kategori TGR`}
        </p>
      </div>

      <div className="relative mt-4 flex items-center justify-between">
        <div className="flex items-center gap-4 text-xs text-white/80">
          <span className="inline-flex items-center gap-1.5">
            <Tag size={14} />
            {Number(cls.ageGroupCount ?? 0)} gol. umur
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Users size={14} />
            {Number(cls.memberCount ?? 0)} anggota
          </span>
        </div>
        <span className="admin-keep-light flex size-9 items-center justify-center rounded-full bg-white text-black transition group-hover:scale-110">
          <ArrowRight size={16} />
        </span>
      </div>

      {mode === "delete" && (
        <div className="absolute inset-0 z-30 flex flex-col justify-end bg-black/85 p-5 text-white backdrop-blur-sm">
          <p className="text-sm font-semibold">Hapus “{cls.class_name}”?</p>
          <p className="mt-1 text-xs text-white/60">
            Semua golongan umur, {isTanding ? "kelas berat badan" : "kategori TGR"}, anggota kelas, dan program terkait kelas ini akan ikut terhapus.
          </p>
          {remove.error && <p className="mt-2 text-xs text-red-300">{remove.error.message}</p>}
          <div className="mt-4 flex items-center gap-3">
            <button
              type="button"
              onClick={() => remove.mutate()}
              disabled={remove.isPending}
              className="h-10 rounded-full bg-red-500 px-5 text-xs font-medium text-white hover:bg-red-600 disabled:opacity-40"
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

export default function ClassesOverview() {
  const [searchParams, setSearchParams] = useSearchParams();
  const page = Math.max(Number(searchParams.get("page")) || 1, 1);
  const limitParam = Number(searchParams.get("limit"));
  const limit = LIMITS.includes(limitParam) ? limitParam : LIMITS[0];
  const classType = searchParams.get("type") ?? "";
  const q = searchParams.get("q") ?? "";

  const update = useCallback(
    (patch: Record<string, string | undefined>) => {
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          Object.entries(patch).forEach(([k, v]) => (v ? next.set(k, v) : next.delete(k)));
          return next;
        },
        { replace: true }
      );
    },
    [setSearchParams]
  );

  const [searchInput, setSearchInput] = useState(q);
  const search = useDebounce(searchInput.trim());
  useEffect(() => {
    if (search !== q) update({ q: search || undefined, page: undefined });
  }, [search, q, update]);

  const { data, isPending, isError, refetch } = useClasses({
    page,
    limit,
    search: q || undefined,
    class_type: classType || undefined,
  });

  const classes = data?.data ?? [];
  const pagination = data?.pagination;

  return (
    <div className="flex flex-col gap-6">
      <section className="flex flex-col gap-4 rounded-3xl bg-white p-6 shadow-sm sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-base font-semibold text-slate-900">Daftar Kelas</h1>
              {pagination && (
                <span className="rounded-full bg-slate-100 px-3 py-1 text-xs text-slate-500">
                  {pagination.totalItems} kelas
                </span>
              )}
            </div>
            <p className="text-xs text-slate-400">
              Kelola kelas Tanding (golongan umur & kelas berat badan) dan Seni (golongan umur & kategori TGR), serta daftar anggotanya.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link to="/golongan-umur" className={secondaryButton}>
              <Tag size={16} />
              Semua Golongan Umur
            </Link>
            <Link to="/tambah-kelas" className={primaryButton}>
              <Plus size={16} />
              Tambah Kelas
            </Link>
          </div>
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap gap-2">
            {[
              { value: "", label: "Semua Tipe" },
              { value: "Tanding", label: "Tanding" },
              { value: "Seni", label: "Seni" },
            ].map((tab) => {
              const active = classType === tab.value;
              return (
                <button
                  key={tab.label}
                  type="button"
                  onClick={() => update({ type: tab.value || undefined, page: undefined })}
                  className={`rounded-full px-4 py-2 text-xs font-medium transition ${
                    active ? "bg-black text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <label className="relative w-full sm:w-72">
            <span className="sr-only">Cari kelas</span>
            <input
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Cari nama kelas..."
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
          <p className="text-sm font-medium text-slate-900">Daftar kelas gagal dimuat.</p>
          <button
            type="button"
            onClick={() => refetch()}
            className="mt-4 rounded-full bg-black px-5 py-2 text-xs font-medium text-white hover:bg-neutral-800"
          >
            Coba lagi
          </button>
        </div>
      ) : classes.length === 0 ? (
        <div className="flex flex-col items-center rounded-3xl bg-white p-12 text-center shadow-sm">
          <Award size={36} className="text-slate-300" />
          <p className="mt-3 text-sm font-medium text-slate-900">
            {q || classType ? "Tidak ada kelas yang sesuai filter." : "Belum ada kelas."}
          </p>
          <p className="mt-1 text-xs text-slate-400">Buat kelas Tanding atau Seni untuk mulai mengelompokkan atlet.</p>
          <Link to="/tambah-kelas" className={`${primaryButton} mt-5`}>
            <Plus size={16} />
            Tambah Kelas
          </Link>
        </div>
      ) : (
        <>
          <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
            {classes.map((cls) => (
              <ClassCard key={cls.id} cls={cls} />
            ))}
          </div>

          {pagination && (
            <section className="rounded-3xl bg-white px-6 py-4 shadow-sm">
              <Pagination
                page={pagination.page}
                limit={pagination.limit}
                totalItems={pagination.totalItems}
                totalPages={pagination.totalPages}
                shown={classes.length}
                limitOptions={LIMITS}
                label="Halaman kelas"
                onPageChange={(p) => update({ page: p > 1 ? String(p) : undefined })}
                onLimitChange={(n) => update({ limit: String(n), page: undefined })}
              />
            </section>
          )}
        </>
      )}
    </div>
  );
}
