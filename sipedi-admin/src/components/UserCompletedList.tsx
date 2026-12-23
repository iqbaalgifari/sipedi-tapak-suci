import { useState } from "react";
import { CheckCircle2, Image as ImageIcon, MessageSquareText, Search, Video } from "lucide-react";
import Avatar from "@/components/ui/Avatar";
import Pagination from "@/components/ui/Pagination";
import ReviewCompletedModal, { REVIEW_STATUS_META } from "@/components/ReviewCompletedModal";
import { useDebounce } from "@/hooks/useDebounce";
import { useUserCompleted } from "@/hooks/useUserData";
import type { CompletedItem, CompletedSort } from "@/repository/DashboardRepository";
import type { DateRangeValue } from "@/utils/dateRange";
import { formatDateTime, formatMinutes } from "@/utils/format";

const LIMITS = [5, 10, 25, 50];

const SkeletonRows = () => (
  <div className="animate-pulse divide-y divide-slate-100">
    {Array.from({ length: 4 }).map((_, i) => (
      <div key={i} className="flex items-center gap-3 py-3">
        <div className="size-11 rounded-xl bg-slate-200" />
        <div className="h-3 w-48 rounded bg-slate-200" />
        <div className="ml-auto h-3 w-24 rounded bg-slate-100" />
      </div>
    ))}
  </div>
);

export default function UserCompletedList({
  userId,
  dateRange,
  programId,
}: {
  userId: string;
  dateRange?: DateRangeValue | null;
  programId?: string;
}) {
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [sort, setSort] = useState<CompletedSort>("newest");
  const [searchInput, setSearchInput] = useState("");
  const [previewProof, setPreviewProof] = useState<{ item: CompletedItem; focus: "all" | "photo" | "video" | "review" } | null>(null);
  const search = useDebounce(searchInput.trim());

  const startDate = dateRange?.startDate;
  const endDate = dateRange?.endDate;
  const filterKey = `${search}|${startDate ?? ""}|${endDate ?? ""}|${programId ?? ""}`;
  const [prevFilterKey, setPrevFilterKey] = useState(filterKey);

  if (filterKey !== prevFilterKey) {
    setPrevFilterKey(filterKey);
    setPage(1);
  }

  const { data, isPending, isError, isFetching, refetch } = useUserCompleted(userId, {
    page,
    limit,
    sort,
    search: search || undefined,
    startDate,
    endDate,
    programId,
  });

  const items = data?.data ?? [];
  const pagination = data?.pagination;

  return (
    <section className="rounded-3xl bg-white p-6 shadow-sm">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h2 className="font-semibold">Riwayat Latihan Selesai</h2>
          <p className="text-xs text-slate-400">
            {pagination ? `${pagination.totalItems} total sesi selesai` : "Daftar latihan yang telah diselesaikan pengguna"}
          </p>
        </div>

        <div className="flex w-full flex-col gap-3 sm:flex-row sm:items-center lg:w-auto">
          <label className="relative w-full sm:w-64">
            <span className="sr-only">Cari latihan selesai</span>
            <input
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Cari nama latihan..."
              className="h-10 w-full rounded-xl border border-slate-200 bg-white pl-4 pr-10 text-sm outline-none transition focus:border-brand focus:ring-2 focus:ring-brand/20"
            />
            <Search size={16} className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-slate-400" />
          </label>

          <select
            value={sort}
            aria-label="Urutkan"
            onChange={(e) => {
              setSort(e.target.value as CompletedSort);
              setPage(1);
            }}
            className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-700 outline-none focus:border-brand focus:ring-2 focus:ring-brand/20"
          >
            <option value="newest">Terbaru dulu</option>
            <option value="oldest">Terlama dulu</option>
          </select>
        </div>
      </div>

      <div className="mt-4">
        {isPending ? (
          <SkeletonRows />
        ) : isError ? (
          <div className="py-8 text-center">
            <p className="text-sm font-medium text-slate-900">Riwayat tidak dapat dimuat.</p>
            <button
              type="button"
              onClick={() => refetch()}
              className="mt-4 rounded-full bg-black px-5 py-2 text-xs font-medium text-white hover:bg-neutral-800"
            >
              Coba lagi
            </button>
          </div>
        ) : items.length === 0 ? (
          <div className="flex flex-col items-center py-10 text-center">
            <CheckCircle2 size={32} className="text-slate-300" />
            <p className="mt-3 text-sm font-medium text-slate-900">
              {search
                ? `Tidak ada hasil yang cocok dengan “${search}”.`
                : !dateRange
                  ? "Belum ada latihan yang selesai."
                  : dateRange.startDate === dateRange.endDate
                    ? "Tidak ada latihan selesai pada tanggal ini."
                    : "Tidak ada latihan selesai dalam rentang tanggal ini."}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {search
                ? "Coba kata kunci lain."
                : dateRange
                  ? "Coba pilih tanggal lain atau atur ulang filter kalender."
                  : "Latihan yang selesai di aplikasi akan muncul di sini."}
            </p>
          </div>
        ) : (
          <>
            <div className={`overflow-x-auto transition-opacity ${isFetching ? "opacity-60" : "opacity-100"}`}>
              <table className="w-full min-w-160 text-left text-xs">
                <thead className="text-slate-400">
                  <tr>
                    <th className="py-2 font-normal">Latihan</th>
                    <th className="py-2 font-normal">Sumber Jurnal</th>
                    <th className="py-2 font-normal">Estimasi</th>
                    <th className="py-2 font-normal">Durasi</th>
                    <th className="py-2 font-normal">Pemeriksaan</th>
                    <th className="py-2 text-right font-normal">Selesai pada</th>
                    <th className="py-2 pl-3 text-right font-normal">Bukti & Nilai</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((c) => {
                    const reviewMeta = REVIEW_STATUS_META[c.reviewStatus ?? "Pending"];
                    return (
                    <tr key={c.id} className="border-t border-slate-100">
                      <td className="py-3 pr-3">
                        <div className="flex items-center gap-3">
                          <Avatar image={c.image} name={c.trainingName} className="size-11 rounded-xl text-base" />
                          <p className="max-w-56 truncate text-sm font-medium text-slate-900">{c.trainingName}</p>
                        </div>
                      </td>
                      <td className="py-3 pr-3 text-slate-500">
                        {c.programName ? (
                          <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-medium text-slate-700">
                            {c.programName}
                          </span>
                        ) : (
                          "Latihan Mandiri"
                        )}
                      </td>
                      <td className="py-3 pr-3 text-slate-500">
                        {c.estimatedMinutes != null ? `~${formatMinutes(c.estimatedMinutes)}` : "–"}
                      </td>
                      <td className="py-3 pr-3 font-medium text-slate-700">
                        {c.estimated ? "~" : ""}
                        {formatMinutes(c.minutes)}
                      </td>
                      <td className="py-3 pr-3">
                        <span className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-medium ${reviewMeta.badge}`}>
                          {reviewMeta.label}
                        </span>
                        {c.athleteNotes ? (
                          <p className="mt-1 max-w-44 truncate text-[11px] text-slate-600" title={c.athleteNotes}>
                            Atlet: “{c.athleteNotes}”
                          </p>
                        ) : null}
                        {c.coachFeedback ? (
                          <p className="mt-1 max-w-44 truncate text-[11px] text-slate-500" title={c.coachFeedback}>
                            Pelatih: “{c.coachFeedback}”
                          </p>
                        ) : null}
                      </td>
                      <td className="py-3 text-right text-slate-500">{formatDateTime(c.completedAt)}</td>
                      <td className="py-3 pl-3 text-right">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          {c.proofImageUrl ? (
                            <button
                              type="button"
                              onClick={() => setPreviewProof({ item: c, focus: "photo" })}
                              className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 px-2.5 py-1 text-[11px] font-medium text-blue-700 transition hover:bg-blue-100"
                            >
                              <ImageIcon size={12} />
                              Foto
                            </button>
                          ) : null}
                          {c.proofVideoUrl ? (
                            <button
                              type="button"
                              onClick={() => setPreviewProof({ item: c, focus: "video" })}
                              className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-medium text-emerald-700 transition hover:bg-emerald-100"
                            >
                              <Video size={12} />
                              Video
                            </button>
                          ) : null}
                          <button
                            type="button"
                            onClick={() => setPreviewProof({ item: c, focus: "review" })}
                            className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-700 transition hover:bg-slate-50"
                          >
                            <MessageSquareText size={12} />
                            Periksa
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                  })}
                </tbody>
              </table>
            </div>

            {pagination && (
              <Pagination
                page={pagination.page}
                limit={pagination.limit}
                totalItems={pagination.totalItems}
                totalPages={pagination.totalPages}
                shown={items.length}
                limitOptions={LIMITS}
                label="Halaman latihan selesai"
                onPageChange={setPage}
                onLimitChange={(n) => {
                  setLimit(n);
                  setPage(1);
                }}
              />
            )}
          </>
        )}
      </div>

      <ReviewCompletedModal
        item={previewProof?.item ?? null}
        focus={previewProof?.focus ?? "all"}
        onClose={() => setPreviewProof(null)}
      />
    </section>
  );
}
