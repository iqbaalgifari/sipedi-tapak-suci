import { useState } from "react";
import { Link } from "react-router-dom";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { ClipboardCheck, Image as ImageIcon, Search, Video } from "lucide-react";
import Avatar from "@/components/ui/Avatar";
import Pagination from "@/components/ui/Pagination";
import ReviewCompletedModal, { REVIEW_STATUS_META } from "@/components/ReviewCompletedModal";
import { useAppSelector } from "@/hooks/useAppDispatch";
import { useDebounce } from "@/hooks/useDebounce";
import { DashboardRepository, type JournalSubmissionItem, type ReviewStatus } from "@/repository/DashboardRepository";
import { formatDateTime, formatMinutes } from "@/utils/format";

const FILTER_TABS: { label: string; value: "" | ReviewStatus }[] = [
  { label: "Semua", value: "" },
  { label: "Menunggu Dicek", value: "Pending" },
  { label: "Sudah Sesuai", value: "Approved" },
  { label: "Perlu Perbaikan", value: "NeedsRevision" },
];

export default function JournalReviewsOverview() {
  const adminId = useAppSelector((state) => state.auth.user?.id);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(15);
  const [statusFilter, setStatusFilter] = useState<"" | ReviewStatus>("Pending");
  const [withProofOnly, setWithProofOnly] = useState(false);
  const [searchInput, setSearchInput] = useState("");
  const search = useDebounce(searchInput.trim());
  const [activeItem, setActiveItem] = useState<{ item: JournalSubmissionItem; focus: "all" | "photo" | "video" | "review" } | null>(null);

  const { data, isPending, isError, isFetching, refetch } = useQuery({
    queryKey: ["journal-submissions", adminId, page, limit, statusFilter, withProofOnly, search],
    queryFn: () =>
      DashboardRepository.getJournalSubmissions({
        page,
        limit,
        status: statusFilter || undefined,
        withProofOnly,
        search: search || undefined,
      }),
    enabled: !!adminId,
    placeholderData: keepPreviousData,
  });

  const items = data?.data ?? [];
  const summary = data?.summary ?? { pending: 0, approved: 0, needsRevision: 0 };
  const pagination = data?.pagination;

  return (
    <div className="flex flex-col gap-6">
      <section className="rounded-3xl bg-white p-6 shadow-sm sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-base font-semibold text-slate-900">Pemeriksaan Latihan & Bukti Atlet</h1>
            <p className="text-xs text-slate-400">
              Periksa setoran latihan mandiri beserta bukti foto/video atlet dan berikan catatan evaluasi dari pelatih.
            </p>
          </div>

          <div className="flex flex-wrap gap-2 text-xs">
            <span className="rounded-full bg-slate-100 px-3 py-1 font-medium text-slate-700">
              {summary.pending} Menunggu Dicek
            </span>
            <span className="rounded-full bg-emerald-50 px-3 py-1 font-medium text-emerald-700">
              {summary.approved} Sesuai
            </span>
            <span className="rounded-full bg-amber-50 px-3 py-1 font-medium text-amber-700">
              {summary.needsRevision} Perlu Perbaikan
            </span>
          </div>
        </div>

        <div className="mt-5 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap gap-1.5">
            {FILTER_TABS.map((tab) => {
              const active = statusFilter === tab.value;
              return (
                <button
                  key={tab.label}
                  type="button"
                  onClick={() => {
                    setStatusFilter(tab.value);
                    setPage(1);
                  }}
                  className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition ${
                    active ? "bg-black text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-slate-600">
              <input
                type="checkbox"
                checked={withProofOnly}
                onChange={(e) => {
                  setWithProofOnly(e.target.checked);
                  setPage(1);
                }}
                className="size-4 rounded border-slate-300"
              />
              Hanya yang melampirkan bukti
            </label>

            <label className="relative w-full sm:w-64">
              <input
                value={searchInput}
                onChange={(e) => {
                  setSearchInput(e.target.value);
                  setPage(1);
                }}
                placeholder="Cari atlet atau latihan..."
                className="h-10 w-full rounded-xl border border-slate-200 bg-white pl-4 pr-10 text-xs outline-none focus:border-brand"
              />
              <Search size={15} className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            </label>
          </div>
        </div>
      </section>

      <section className="rounded-3xl bg-white p-6 shadow-sm">
        {isPending ? (
          <div className="space-y-3 py-4">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="h-14 animate-pulse rounded-2xl bg-slate-100" />
            ))}
          </div>
        ) : isError ? (
          <div className="py-10 text-center">
            <p className="text-sm font-medium text-slate-900">Gagal memuat daftar pemeriksaan.</p>
            <button
              type="button"
              onClick={() => refetch()}
              className="mt-3 rounded-full bg-black px-5 py-2 text-xs font-medium text-white"
            >
              Coba lagi
            </button>
          </div>
        ) : items.length === 0 ? (
          <div className="flex flex-col items-center py-12 text-center">
            <ClipboardCheck size={36} className="text-slate-300" />
            <p className="mt-3 text-sm font-medium text-slate-900">Belum ada setoran latihan pada filter ini.</p>
            <p className="mt-1 text-xs text-slate-400">
              Latihan yang diselesaikan atlet Anda akan muncul di sini untuk diperiksa.
            </p>
          </div>
        ) : (
          <>
            <div className={`overflow-x-auto transition-opacity ${isFetching ? "opacity-60" : "opacity-100"}`}>
              <table className="w-full min-w-190 text-left text-xs">
                <thead className="text-slate-400">
                  <tr>
                    <th className="py-2 font-normal">Atlet</th>
                    <th className="py-2 font-normal">Latihan & Sumber Jurnal</th>
                    <th className="py-2 font-normal">Durasi</th>
                    <th className="py-2 font-normal">Bukti</th>
                    <th className="py-2 font-normal">Status & Catatan</th>
                    <th className="py-2 text-right font-normal">Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((item) => {
                    const meta = REVIEW_STATUS_META[item.reviewStatus ?? "Pending"];
                    return (
                      <tr key={item.id} className="border-t border-slate-100">
                        <td className="py-3 pr-3">
                          <div className="flex items-center gap-2.5">
                            <Avatar image={item.userImage} name={item.username} className="size-9 rounded-full text-xs" />
                            <div>
                              <Link to={`/detail-pengguna/${item.userId}`} className="font-medium text-slate-900 hover:underline">
                                {item.username}
                              </Link>
                              <p className="text-[11px] text-slate-400">{formatDateTime(item.completedAt)}</p>
                            </div>
                          </div>
                        </td>
                        <td className="py-3 pr-3">
                          <p className="font-medium text-slate-900">{item.trainingName}</p>
                          <p className="text-[11px] text-slate-500">
                            {item.programName ? `Jurnal: ${item.programName}` : "Latihan Mandiri"}
                          </p>
                        </td>
                        <td className="py-3 pr-3 text-slate-600">
                          {item.estimated ? "~" : ""}
                          {formatMinutes(item.minutes)}
                        </td>
                        <td className="py-3 pr-3">
                          {item.proofImageUrl || item.proofVideoUrl ? (
                            <div className="inline-flex gap-1.5">
                              {item.proofImageUrl ? (
                                <button
                                  type="button"
                                  onClick={() => setActiveItem({ item, focus: "photo" })}
                                  className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2.5 py-1 text-[11px] font-medium text-blue-700 hover:bg-blue-100"
                                >
                                  <ImageIcon size={12} />
                                  Foto
                                </button>
                              ) : null}
                              {item.proofVideoUrl ? (
                                <button
                                  type="button"
                                  onClick={() => setActiveItem({ item, focus: "video" })}
                                  className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-medium text-emerald-700 hover:bg-emerald-100"
                                >
                                  <Video size={12} />
                                  Video
                                </button>
                              ) : null}
                            </div>
                          ) : (
                            <span className="text-slate-300">Tanpa lampiran</span>
                          )}
                        </td>
                        <td className="py-3 pr-3">
                          <span className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-medium ${meta.badge}`}>
                            {meta.label}
                          </span>
                          {item.athleteNotes ? (
                            <p className="mt-1 max-w-56 truncate text-[11px] text-slate-600" title={item.athleteNotes}>
                              Atlet: “{item.athleteNotes}”
                            </p>
                          ) : null}
                          {item.coachFeedback ? (
                            <p className="mt-1 max-w-56 truncate text-[11px] text-slate-500" title={item.coachFeedback}>
                              Pelatih: “{item.coachFeedback}”
                            </p>
                          ) : null}
                        </td>
                        <td className="py-3 text-right">
                          <button
                            type="button"
                            onClick={() => setActiveItem({ item, focus: "review" })}
                            className="rounded-full bg-black px-3.5 py-1.5 text-[11px] font-medium text-white hover:bg-neutral-800"
                          >
                            {item.reviewStatus === "Pending" ? "Periksa" : "Ubah Catatan"}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {pagination ? (
              <div className="mt-4">
                <Pagination
                  page={pagination.page}
                  limit={pagination.limit}
                  totalItems={pagination.totalItems}
                  totalPages={pagination.totalPages}
                  shown={items.length}
                  limitOptions={[15, 30, 50]}
                  label="Halaman pemeriksaan"
                  onPageChange={setPage}
                  onLimitChange={(n) => {
                    setLimit(n);
                    setPage(1);
                  }}
                />
              </div>
            ) : null}
          </>
        )}
      </section>

      <ReviewCompletedModal
        item={activeItem?.item ?? null}
        focus={activeItem?.focus ?? "review"}
        athleteName={activeItem?.item.username}
        onClose={() => setActiveItem(null)}
      />
    </div>
  );
}
