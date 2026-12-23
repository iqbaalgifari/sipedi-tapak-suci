import { useCallback, useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ArrowRight, CalendarRange, Copy, FileDown, Plus, Search, Trash2, Users } from "lucide-react";
import Pagination from "@/components/ui/Pagination";
import { primaryButton } from "@/components/ui/FormStyles";
import { GridSkeleton } from "@/components/ui/PageState";
import { useDebounce } from "@/hooks/useDebounce";
import { invalidateCoaching, useClasses, usePrograms } from "@/hooks/useCoaching";
import type { ApiError } from "@/repository/AuthRepository";
import {
  ProgramRepository,
  type PeriodType,
  type ProgramStatus,
  type TrainingProgram,
} from "@/repository/CoachingRepository";
import { formatShortDate } from "@/utils/format";

const LIMITS = [9, 18, 36];

const PERIOD_LABEL: Record<PeriodType, string> = {
  Daily: "Harian",
  Weekly: "Mingguan",
  Monthly: "Bulanan",
};

const STATUS_STYLE: Record<ProgramStatus, { label: string; badge: string }> = {
  Draft: { label: "Draf", badge: "bg-slate-100 text-slate-600" },
  Published: { label: "Terbit", badge: "bg-teal-50 text-teal-700" },
  Archived: { label: "Arsip", badge: "bg-amber-50 text-amber-700" },
};

export default function ProgramsOverview() {
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();

  const page = Math.max(Number(searchParams.get("page")) || 1, 1);
  const limitParam = Number(searchParams.get("limit"));
  const limit = LIMITS.includes(limitParam) ? limitParam : LIMITS[0];
  const classId = searchParams.get("class_id") ?? "";
  const periodType = searchParams.get("period_type") ?? "";
  const status = searchParams.get("status") ?? "";
  const scopeFilter = searchParams.get("is_public") ?? "";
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

  const { data: classesRes } = useClasses({ page: 1, limit: 100 });
  const classes = classesRes?.data ?? [];

  const { data, isPending, isError, refetch } = usePrograms({
    page,
    limit,
    search: q || undefined,
    class_id: classId || undefined,
    period_type: periodType || undefined,
    status: status || undefined,
    is_public: scopeFilter || undefined,
  });

  const programs = data?.data ?? [];
  const pagination = data?.pagination;

  const removeProgram = useMutation<unknown, ApiError, string>({
    mutationFn: (id) => ProgramRepository.remove(id),
    onSuccess: () => invalidateCoaching(queryClient),
  });

  const [duplicating, setDuplicating] = useState<TrainingProgram | null>(null);
  const [dupName, setDupName] = useState("");
  const [dupStartDate, setDupStartDate] = useState("");
  const [dupCopyEnrollments, setDupCopyEnrollments] = useState(true);
  const [dupError, setDupError] = useState("");
  const [exportingId, setExportingId] = useState<string | null>(null);

  const duplicateProgram = useMutation<unknown, ApiError, { id: string; name: string; startDate: string; copy: boolean }>({
    mutationFn: ({ id, name, startDate, copy }) =>
      ProgramRepository.duplicate(id, {
        program_name: name || undefined,
        start_date: startDate || undefined,
        copy_enrollments: copy,
      }),
    onSuccess: () => {
      setDuplicating(null);
      setDupError("");
      invalidateCoaching(queryClient);
    },
    onError: (err) => setDupError(err.message),
  });

  const openDuplicate = (p: TrainingProgram) => {
    const d = new Date(`${p.end_date}T00:00:00Z`);
    d.setUTCDate(d.getUTCDate() + 1);
    if (d.getUTCDay() === 0) d.setUTCDate(d.getUTCDate() + 1);
    setDupName(`${p.program_name} (Salinan)`);
    setDupStartDate(d.toISOString().slice(0, 10));
    setDupCopyEnrollments(true);
    setDupError("");
    setDuplicating(p);
  };

  const handleExportCsv = async (p: TrainingProgram) => {
    setExportingId(p.id);
    try {
      await ProgramRepository.exportCsv(p.id, p.program_name);
    } catch {
      // handled silently or toast fallback
    } finally {
      setExportingId(null);
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <section className="flex flex-col gap-4 rounded-3xl bg-white p-6 shadow-sm sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-base font-semibold text-slate-900">Jurnal Kepelatihan</h1>
              {pagination && (
                <span className="rounded-full bg-slate-100 px-3 py-1 text-xs text-slate-500">
                  {pagination.totalItems} jurnal
                </span>
              )}
            </div>
            <p className="text-xs text-slate-400">
              Buku jurnal agenda latihan harian, mingguan, atau bulanan per kelas, golongan umur, dan kelas berat / kategori TGR lengkap dengan fokus sesi dan evaluasi pelatih.
            </p>
          </div>

          <Link to="/tambah-jurnal" className={primaryButton}>
            <Plus size={16} />
            Tambah Jurnal
          </Link>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <label className="relative">
            <span className="sr-only">Cari jurnal</span>
            <input
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Cari nama jurnal..."
              className="h-11 w-full rounded-xl border border-slate-200 bg-white pl-4 pr-10 text-sm outline-none focus:border-brand focus:ring-2 focus:ring-brand/20"
            />
            <Search size={16} className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-slate-400" />
          </label>

          <select
            value={classId}
            onChange={(e) => update({ class_id: e.target.value || undefined, page: undefined })}
            className="h-11 rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-700 outline-none focus:border-brand"
          >
            <option value="">Semua Kelas</option>
            {classes.map((c) => (
              <option key={c.id} value={c.id}>
                {c.class_name} ({c.class_type})
              </option>
            ))}
          </select>

          <select
            value={periodType}
            onChange={(e) => update({ period_type: e.target.value || undefined, page: undefined })}
            className="h-11 rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-700 outline-none focus:border-brand"
          >
            <option value="">Semua Periode</option>
            <option value="Daily">Harian</option>
            <option value="Weekly">Mingguan</option>
            <option value="Monthly">Bulanan</option>
          </select>

          <select
            value={status}
            onChange={(e) => update({ status: e.target.value || undefined, page: undefined })}
            className="h-11 rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-700 outline-none focus:border-brand"
          >
            <option value="">Semua Status</option>
            <option value="Published">Terbit</option>
            <option value="Draft">Draf</option>
            <option value="Archived">Arsip</option>
          </select>

          <select
            value={scopeFilter}
            onChange={(e) => update({ is_public: e.target.value || undefined, page: undefined })}
            className="h-11 rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-700 outline-none focus:border-brand"
          >
            <option value="">Semua Cakupan</option>
            <option value="true">Jurnal Umum</option>
            <option value="false">Khusus Kelas</option>
          </select>
        </div>
      </section>

      {isPending ? (
        <GridSkeleton count={6} />
      ) : isError ? (
        <div className="rounded-3xl bg-white p-10 text-center shadow-sm">
          <p className="text-sm font-medium text-slate-900">Daftar jurnal gagal dimuat.</p>
          <button
            type="button"
            onClick={() => refetch()}
            className="mt-4 rounded-full bg-black px-5 py-2 text-xs font-medium text-white hover:bg-neutral-800"
          >
            Coba lagi
          </button>
        </div>
      ) : programs.length === 0 ? (
        <div className="flex flex-col items-center rounded-3xl bg-white p-12 text-center shadow-sm">
          <CalendarRange size={36} className="text-slate-300" />
          <p className="mt-3 text-sm font-medium text-slate-900">
            {q || classId || periodType || status ? "Tidak ada jurnal yang sesuai filter." : "Belum ada jurnal kepelatihan."}
          </p>
          <p className="mt-1 text-xs text-slate-400">
            Buat jurnal kepelatihan pertama sebagai pegangan materi dan agenda latihan atlet.
          </p>
          <Link to="/tambah-jurnal" className={`${primaryButton} mt-5`}>
            <Plus size={16} />
            Tambah Jurnal
          </Link>
        </div>
      ) : (
        <>
          <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
            {programs.map((p) => {
              const st = STATUS_STYLE[p.status] ?? STATUS_STYLE.Draft;
              return (
                <article
                  key={p.id}
                  className="group flex flex-col justify-between rounded-3xl bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium ${st.badge}`}>
                          {st.label}
                        </span>
                        <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-600">
                          {PERIOD_LABEL[p.period_type]}
                        </span>
                        {p.is_public && (
                          <span className="rounded-full bg-sky-50 px-2.5 py-0.5 text-[11px] font-medium text-sky-700">
                            Umum
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          title="Duplikat jurnal & jadwal"
                          onClick={() => openDuplicate(p)}
                          className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                        >
                          <Copy size={15} />
                        </button>
                        <button
                          type="button"
                          title="Unduh rekap CSV"
                          disabled={exportingId === p.id}
                          onClick={() => handleExportCsv(p)}
                          className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 disabled:opacity-40"
                        >
                          <FileDown size={15} />
                        </button>
                        <button
                          type="button"
                          title="Hapus jurnal"
                          disabled={removeProgram.isPending}
                          onClick={() => {
                            if (window.confirm(`Hapus jurnal "${p.program_name}"?`)) {
                              removeProgram.mutate(p.id);
                            }
                          }}
                          className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-500"
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </div>

                    <Link
                      to={`/detail-jurnal/${p.id}`}
                      className="mt-3 block text-base font-bold text-slate-900 hover:underline"
                    >
                      {p.program_name}
                    </Link>

                    <p className="mt-1 text-xs font-medium text-slate-600">
                      {p.class?.class_name
                        ? `${p.class.class_name}${p.age_group ? ` · ${p.age_group.age_group_name}` : " · Semua Golongan Umur"}`
                        : "Jurnal Umum (Terbuka untuk Semua Pesilat)"}
                      {p.weight_class
                        ? ` · ${p.weight_class.weight_class_name} (${p.weight_class.min_weight_kg}–${p.weight_class.max_weight_kg} kg)`
                        : ""}
                      {p.seni_category ? ` · ${p.seni_category.category_name}` : ""}
                    </p>

                    {p.program_description && (
                      <p className="mt-2 line-clamp-2 text-xs text-slate-400">{p.program_description}</p>
                    )}

                    <p className="mt-3 text-xs text-slate-500">
                      Periode:{" "}
                      <span className="font-medium text-slate-700">
                        {formatShortDate(p.start_date)} – {formatShortDate(p.end_date)}
                      </span>
                    </p>
                  </div>

                  <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-3">
                    <div className="flex items-center gap-4 text-xs text-slate-500">
                      <span className="inline-flex items-center gap-1">
                        <CalendarRange size={14} />
                        {Number(p.scheduleCount ?? 0)} sesi
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Users size={14} />
                        {Number(p.enrollmentCount ?? 0)} peserta
                      </span>
                    </div>

                    <Link
                      to={`/detail-jurnal/${p.id}`}
                      className="inline-flex items-center gap-1 rounded-full bg-black px-3.5 py-1.5 text-xs font-medium text-white transition hover:bg-neutral-800"
                    >
                      Detail
                      <ArrowRight size={13} />
                    </Link>
                  </div>
                </article>
              );
            })}
          </div>

          {pagination && (
            <section className="rounded-3xl bg-white px-6 py-4 shadow-sm">
              <Pagination
                page={pagination.page}
                limit={pagination.limit}
                totalItems={pagination.totalItems}
                totalPages={pagination.totalPages}
                shown={programs.length}
                limitOptions={LIMITS}
                label="Halaman jurnal"
                onPageChange={(p) => update({ page: p > 1 ? String(p) : undefined })}
                onLimitChange={(n) => update({ limit: String(n), page: undefined })}
              />
            </section>
          )}
        </>
      )}

      {duplicating && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              duplicateProgram.mutate({
                id: duplicating.id,
                name: dupName.trim(),
                startDate: dupStartDate,
                copy: dupCopyEnrollments,
              });
            }}
            className="w-full max-w-md rounded-3xl bg-white p-6 shadow-xl"
          >
            <h2 className="text-base font-semibold text-slate-900">Duplikat Jurnal Kepelatihan</h2>
            <p className="mt-1 text-xs text-slate-500">
              Jadwal sesi dari “{duplicating.program_name}” akan disalin otomatis mulai tanggal baru sebagai Draf (hari Minggu otomatis dilewati).
            </p>

            <div className="mt-4 flex flex-col gap-3">
              <label className="flex flex-col gap-1">
                <span className="text-xs font-medium text-slate-600">Nama Jurnal Baru</span>
                <input
                  type="text"
                  required
                  value={dupName}
                  onChange={(e) => setDupName(e.target.value)}
                  className="h-11 rounded-xl border border-slate-200 px-3 text-sm outline-none focus:border-black"
                />
              </label>

              <label className="flex flex-col gap-1">
                <span className="text-xs font-medium text-slate-600">Tanggal Mulai Baru</span>
                <input
                  type="date"
                  required
                  value={dupStartDate}
                  onChange={(e) => setDupStartDate(e.target.value)}
                  className="h-11 rounded-xl border border-slate-200 px-3 text-sm outline-none focus:border-black"
                />
              </label>

              <label className="mt-1 flex items-center gap-2 text-xs text-slate-700">
                <input
                  type="checkbox"
                  checked={dupCopyEnrollments}
                  onChange={(e) => setDupCopyEnrollments(e.target.checked)}
                  className="size-4 rounded border-slate-300"
                />
                Salin daftar peserta aktif ({Number(duplicating.enrollmentCount ?? 0)} atlet)
              </label>
            </div>

            {dupError && <p className="mt-3 text-xs text-red-500">{dupError}</p>}

            <div className="mt-6 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDuplicating(null)}
                className="rounded-full px-4 py-2 text-xs font-medium text-slate-500 hover:bg-slate-100"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={duplicateProgram.isPending}
                className="rounded-full bg-black px-5 py-2 text-xs font-medium text-white hover:bg-neutral-800 disabled:opacity-50"
              >
                {duplicateProgram.isPending ? "Menyalin..." : "Duplikat Jurnal"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
