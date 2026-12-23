import { useCallback, useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Dumbbell, Layers, Plus, Search } from "lucide-react";
import Pagination from "@/components/ui/Pagination";
import TrainingCard from "@/components/ui/TrainingCard";
import { GridSkeleton } from "@/components/ui/PageState";
import { primaryButton, secondaryButton } from "@/components/ui/FormStyles";
import { useDebounce } from "@/hooks/useDebounce";
import { useTrainings } from "@/hooks/useCoaching";

const LIMITS = [9, 18, 36];

export default function TrainingsOverview() {
  const [searchParams, setSearchParams] = useSearchParams();
  const page = Math.max(Number(searchParams.get("page")) || 1, 1);
  const limitParam = Number(searchParams.get("limit"));
  const limit = LIMITS.includes(limitParam) ? limitParam : LIMITS[0];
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

  const { data, isPending, isError, refetch } = useTrainings({
    page,
    limit,
    search: q || undefined,
  });

  const trainings = data?.data ?? [];
  const pagination = data?.pagination;

  return (
    <div className="flex flex-col gap-6">
      <section className="flex flex-col gap-4 rounded-3xl bg-white p-6 shadow-sm sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-base font-semibold text-slate-900">Daftar Latihan</h1>
              {pagination && (
                <span className="rounded-full bg-slate-100 px-3 py-1 text-xs text-slate-500">
                  {pagination.totalItems} latihan
                </span>
              )}
            </div>
            <p className="text-xs text-slate-400">
              Kelola paket latihan beserta gerakan di dalamnya untuk digunakan pada jadwal program pelatihan.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link to="/gerakan" className={secondaryButton}>
              <Layers size={16} />
              Daftar Gerakan
            </Link>
            <Link to="/tambah-latihan" className={primaryButton}>
              <Plus size={16} />
              Tambah Latihan
            </Link>
          </div>
        </div>

        <label className="relative w-full sm:w-80">
          <span className="sr-only">Cari latihan</span>
          <input
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Cari nama atau deskripsi latihan..."
            className="h-11 w-full rounded-xl border border-slate-200 bg-white pl-4 pr-10 text-sm outline-none transition focus:border-brand focus:ring-2 focus:ring-brand/20"
          />
          <Search size={16} className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-slate-400" />
        </label>
      </section>

      {isPending ? (
        <GridSkeleton count={6} />
      ) : isError ? (
        <div className="rounded-3xl bg-white p-10 text-center shadow-sm">
          <p className="text-sm font-medium text-slate-900">Daftar latihan gagal dimuat.</p>
          <button
            type="button"
            onClick={() => refetch()}
            className="mt-4 rounded-full bg-black px-5 py-2 text-xs font-medium text-white hover:bg-neutral-800"
          >
            Coba lagi
          </button>
        </div>
      ) : trainings.length === 0 ? (
        <div className="flex flex-col items-center rounded-3xl bg-white p-12 text-center shadow-sm">
          <Dumbbell size={36} className="text-slate-300" />
          <p className="mt-3 text-sm font-medium text-slate-900">
            {q ? `Tidak ada latihan yang cocok dengan “${q}”.` : "Belum ada latihan."}
          </p>
          <p className="mt-1 text-xs text-slate-400">
            {q ? "Coba kata kunci lain." : "Tambahkan latihan pertama untuk menyusun materi gerakan dan jadwal program."}
          </p>
          {!q && (
            <Link to="/tambah-latihan" className={`${primaryButton} mt-5`}>
              <Plus size={16} />
              Tambah Latihan
            </Link>
          )}
        </div>
      ) : (
        <>
          <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
            {trainings.map((tr) => (
              <TrainingCard key={tr.id} training={tr} />
            ))}
          </div>

          {pagination && (
            <section className="rounded-3xl bg-white px-6 py-4 shadow-sm">
              <Pagination
                page={pagination.page}
                limit={pagination.limit}
                totalItems={pagination.totalItems}
                totalPages={pagination.totalPages}
                shown={trainings.length}
                limitOptions={LIMITS}
                label="Halaman latihan"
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
