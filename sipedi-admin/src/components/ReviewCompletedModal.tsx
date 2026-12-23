import { useEffect, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, Clock3, ExternalLink, Image as ImageIcon, MessageSquareText, RotateCcw, Video, X } from "lucide-react";
import { DashboardRepository, type CompletedItem, type ReviewStatus } from "@/repository/DashboardRepository";
import { formatDateTime } from "@/utils/format";

export const REVIEW_STATUS_META: Record<
  ReviewStatus,
  { label: string; badge: string }
> = {
  Pending: { label: "Menunggu Dicek", badge: "bg-slate-100 text-slate-600" },
  Approved: { label: "Sesuai", badge: "bg-emerald-50 text-emerald-700" },
  NeedsRevision: { label: "Perlu Perbaikan", badge: "bg-amber-50 text-amber-700" },
};

const STATUS_OPTIONS: { value: ReviewStatus; label: string; icon: typeof CheckCircle2 }[] = [
  { value: "Approved", label: "Sudah Sesuai", icon: CheckCircle2 },
  { value: "NeedsRevision", label: "Perlu Perbaikan", icon: RotateCcw },
  { value: "Pending", label: "Menunggu Dicek", icon: Clock3 },
];

export default function ReviewCompletedModal({
  item,
  focus = "all",
  athleteName,
  onClose,
}: {
  item: CompletedItem | null;
  focus?: "all" | "photo" | "video" | "review";
  athleteName?: string;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const [status, setStatus] = useState<ReviewStatus>("Approved");
  const [feedback, setFeedback] = useState("");
  const [viewFocus, setViewFocus] = useState(focus);

  useEffect(() => {
    if (!item) return;
    setStatus(item.reviewStatus && item.reviewStatus !== "Pending" ? item.reviewStatus : "Approved");
    setFeedback(item.coachFeedback ?? "");
    setViewFocus(focus);
  }, [item, focus]);

  const mutation = useMutation({
    mutationFn: () =>
      DashboardRepository.reviewCompletedTraining(item!.id, {
        review_status: status,
        coach_feedback: feedback.trim() || null,
      }),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["user-completed"] }),
        queryClient.invalidateQueries({ queryKey: ["journal-submissions"] }),
        queryClient.invalidateQueries({ queryKey: ["dashboard"] }),
      ]);
      onClose();
    },
  });

  if (!item) return null;

  const showPhoto =
    Boolean(item.proofImageUrl) &&
    (viewFocus === "photo" || viewFocus === "all" || viewFocus === "review" || !item.proofVideoUrl);
  const showVideo =
    Boolean(item.proofVideoUrl) &&
    (viewFocus === "video" || viewFocus === "all" || viewFocus === "review" || !item.proofImageUrl);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="max-h-[90vh] w-full max-w-2xl overflow-x-hidden overflow-y-auto rounded-3xl bg-white p-6 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-4">
          <div className="min-w-0 flex-1">
            <h3 className="break-words text-base font-semibold text-slate-900">
              {athleteName ? `${athleteName} — ` : ""}
              {item.trainingName}
            </h3>
            <p className="mt-0.5 text-xs text-slate-500">
              Selesai pada {formatDateTime(item.completedAt)}
              {item.programName ? ` · Jurnal: ${item.programName}` : " · Latihan Mandiri"}
            </p>
          </div>
          <button
            type="button"
            aria-label="Tutup modal pemeriksaan"
            onClick={onClose}
            className="rounded-full p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
          >
            <X size={18} />
          </button>
        </div>

        <div className="mt-5 space-y-5">
          {showPhoto && item.proofImageUrl ? (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700">
                  <ImageIcon size={14} className="text-blue-600" />
                  Foto Bukti Latihan
                </span>
                <a
                  href={item.proofImageUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 hover:underline"
                >
                  Buka di tab baru
                  <ExternalLink size={12} />
                </a>
              </div>
              <img
                src={item.proofImageUrl}
                alt={`Bukti foto ${item.trainingName}`}
                className="max-h-80 w-full rounded-2xl border border-slate-100 bg-slate-50 object-contain"
              />
            </div>
          ) : null}

          {showVideo && item.proofVideoUrl ? (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700">
                  <Video size={14} className="text-emerald-600" />
                  Video Bukti Latihan
                </span>
                <a
                  href={item.proofVideoUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 hover:underline"
                >
                  Buka di tab baru
                  <ExternalLink size={12} />
                </a>
              </div>
              <video
                src={item.proofVideoUrl}
                controls
                playsInline
                className="max-h-80 w-full rounded-2xl border border-slate-100 bg-black"
              />
            </div>
          ) : null}

          {!item.proofImageUrl && !item.proofVideoUrl ? (
            <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 px-4 py-4 text-center text-xs text-slate-500">
              Atlet menyelesaikan latihan tanpa menyertakan lampiran foto atau video.
            </div>
          ) : null}

          {item.athleteNotes ? (
            <div className="max-h-48 overflow-x-hidden overflow-y-auto rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                Catatan / Kendala dari Atlet
              </p>
              <p className="mt-1 whitespace-pre-wrap break-words [overflow-wrap:anywhere] text-xs leading-relaxed text-slate-800">
                {item.athleteNotes}
              </p>
            </div>
          ) : null}

          {item.proofImageUrl && item.proofVideoUrl && viewFocus !== "all" && viewFocus !== "review" ? (
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setViewFocus("all")}
                className="rounded-full border border-slate-200 px-3.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                Tampilkan Foto & Video Sekaligus
              </button>
            </div>
          ) : null}

          <div className="border-t border-slate-100 pt-4">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-900">
              <MessageSquareText size={15} className="text-brand" />
              Pemeriksaan & Umpan Balik Pelatih
            </div>

            <div className="mt-3 grid grid-cols-3 gap-2">
              {STATUS_OPTIONS.map((opt) => {
                const Icon = opt.icon;
                const active = status === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setStatus(opt.value)}
                    className={`flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2.5 text-xs font-medium transition ${
                      active
                        ? "border-black bg-black text-white"
                        : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                    }`}
                  >
                    <Icon size={14} />
                    {opt.label}
                  </button>
                );
              })}
            </div>

            <label className="mt-3 block">
              <span className="text-xs font-medium text-slate-600">Catatan Evaluasi untuk Atlet (Opsional)</span>
              <textarea
                rows={3}
                value={feedback}
                onChange={(e) => setFeedback(e.target.value)}
                placeholder="mis. Kuda-kuda sudah stabil, tingkatkan kecepatan tarikan kaki di sesi berikutnya."
                className="mt-1.5 w-full rounded-xl border border-slate-200 p-3 text-xs text-slate-800 outline-none focus:border-black"
              />
            </label>

            {mutation.isError ? (
              <p className="mt-2 text-xs text-red-500">
                {(mutation.error as { message?: string })?.message ?? "Gagal menyimpan pemeriksaan."}
              </p>
            ) : null}

            <div className="mt-4 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={onClose}
                className="rounded-full border border-slate-200 px-4 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={mutation.isPending}
                onClick={() => mutation.mutate()}
                className="rounded-full bg-black px-5 py-2 text-xs font-medium text-white hover:bg-neutral-800 disabled:opacity-50"
              >
                {mutation.isPending ? "Menyimpan..." : "Simpan Pemeriksaan"}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
