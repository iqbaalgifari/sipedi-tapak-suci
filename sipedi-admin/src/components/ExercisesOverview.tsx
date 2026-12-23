import { useCallback, useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Dumbbell, Plus, Search } from "lucide-react";
import Breadcrumb from "@/components/ui/Breadcrumb";
import ExerciseCard from "@/components/ui/ExerciseCard";
import Pagination from "@/components/ui/Pagination";
import { GridSkeleton } from "@/components/ui/PageState";
import { primaryButton } from "@/components/ui/FormStyles";
import { useDebounce } from "@/hooks/useDebounce";
import { useExercises, useTrainings } from "@/hooks/useCoaching";

const LIMITS = [9, 18, 36];

export default function ExercisesOverview() {
  const [searchParams, setSearchParams] = useSearchParams();
  const page = Math.max(Number(searchParams.get("page")) || 1, 1);
  const limitParam = Number(searchParams.get("limit"));
  const limit = LIMITS.includes(limitParam) ? limitParam : LIMITS[0];
  const trainingId = searchParams.get("trainingId") ?? "";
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

  const { data: trainingsRes } = useTrainings({ page: 1, limit: 200 });
  const trainings = trainingsRes?.data ?? [];

  const { data, isPending, isError, refetch } = useExercises({
    page,
    limit,
    search: q || undefined,
    trainingId: trainingId || undefined,
  });

  const exercises = data?.data ?? [];
  const pagination = data?.pagination;

  const addUrl = trainingId ? `/tambah-gerakan?trainingId=${trainingId}` : "/tambah-gerakan";

  return (
    <div className="flex flex-col gap-6">
      <section className="flex flex-col gap-4 rounded-3xl bg-white p-6 shadow-sm sm:p-8">
        <Breadcrumb
          items={[
            { label: "Latihan", to: "/daftar-latihan" },
            { label: "Daftar Gerakan" },
          ]}
        />

        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-base font-semibold text-slate-900">Daftar Gerakan</h1>
              {pagination && (
                <span className="rounded-full bg-slate-100 px-3 py-1 text-xs text-slate-500">
                  {pagination.totalItems} gerakan
                </span>
              )}
            </div>
            <p className="text-xs text-slate-400">Kelola seluruh gerakan beserta gambar, video, dan target repetisi/waktu/jarak.</p>
          </div>

          <Link to={addUrl} className={primaryButton}>
            <Plus size={16} />
            Tambah Gerakan
          </Link>
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <label className="relative w-full sm:w-72">
            <span className="sr-only">Cari gerakan</span>
            <input
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Cari nama gerakan..."
              className="h-11 w-full rounded-xl border border-slate-200 bg-white pl-4 pr-10 text-sm outline-none transition focus:border-brand focus:ring-2 focus:ring-brand/20"
            />
            <Search size={16} className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-slate-400" />
          </label>

          <select
            value={trainingId}
            onChange={(e) => update({ trainingId: e.target.value || undefined, page: undefined })}
            className="h-11 rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-700 outline-none focus:border-brand focus:ring-2 focus:ring-brand/20"
          >
            <option value="">Semua Latihan</option>
            {trainings.map((t) => (
              <option key={t.id} value={t.id}>
                {t.training_name}
              </option>
            ))}
          </select>
        </div>
      </section>

      {isPending ? (
        <GridSkeleton count={6} />
      ) : isError ? (
        <div className="rounded-3xl bg-white p-10 text-center shadow-sm">
          <p className="text-sm font-medium text-slate-900">Daftar gerakan gagal dimuat.</p>
          <button
            type="button"
            onClick={() => refetch()}
            className="mt-4 rounded-full bg-black px-5 py-2 text-xs font-medium text-white hover:bg-neutral-800"
          >
            Coba lagi
          </button>
        </div>
      ) : exercises.length === 0 ? (
        <div className="flex flex-col items-center rounded-3xl bg-white p-12 text-center shadow-sm">
          <Dumbbell size={36} className="text-slate-300" />
          <p className="mt-3 text-sm font-medium text-slate-900">
            {q || trainingId ? "Tidak ada gerakan yang sesuai filter." : "Belum ada gerakan."}
          </p>
          <Link to={addUrl} className={`${primaryButton} mt-5`}>
            <Plus size={16} />
            Tambah Gerakan
          </Link>
        </div>
      ) : (
        <>
          <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
            {exercises.map((e) => (
              <ExerciseCard key={e.id} exercise={e} showTrainingBadge />
            ))}
          </div>

          {pagination && (
            <section className="rounded-3xl bg-white px-6 py-4 shadow-sm">
              <Pagination
                page={pagination.page}
                limit={pagination.limit}
                totalItems={pagination.totalItems}
                totalPages={pagination.totalPages}
                shown={exercises.length}
                limitOptions={LIMITS}
                label="Halaman gerakan"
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
