"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Dumbbell, X } from "lucide-react";
import { PageTitle, Phone, TabBar, useRequireAuth } from "@/components/chrome";
import { calendarCells, formatDayLabel, formatTime, minutesOf, monthTitle, shiftMonth, toDateString } from "@/lib/format";
import { martialArtRepository } from "@/lib/repositories";
import { t } from "@/lib/strings";

const EMPTY = { summary: { sessions: 0, minutes: 0, active_days: 0 }, days: {} as Record<string, number> };

export default function ReportPage() {
  const ready = useRequireAuth();
  const today = toDateString(new Date());
  const [selected, setSelected] = useState(today);
  const [month, setMonth] = useState(today.slice(0, 7));
  const [overview, setOverview] = useState(EMPTY);
  const [sessions, setSessions] = useState<any[]>([]);
  const [loadingSessions, setLoadingSessions] = useState(false);
  const [selectedSession, setSelectedSession] = useState<any | null>(null);
  const overviewReq = useRef(0);
  const sessionsReq = useRef(0);

  const loadOverview = useCallback(async (value: string) => {
    const reqId = ++overviewReq.current;
    try {
      const response = await martialArtRepository.GetReportOverview(value);
      if (reqId === overviewReq.current && response?.status === 200) setOverview(response.data);
    } catch {
      /* ringkasan bulan tetap kosong */
    }
  }, []);

  const loadSessions = useCallback(async (date: string) => {
    const reqId = ++sessionsReq.current;
    setLoadingSessions(true);
    try {
      const response = await martialArtRepository.GetAllFinishedTrainingByDate(date);
      if (reqId !== sessionsReq.current) return;
      setSessions(response?.status === 200 ? response.data : []);
    } catch {
      if (reqId === sessionsReq.current) setSessions([]);
    } finally {
      if (reqId === sessionsReq.current) setLoadingSessions(false);
    }
  }, []);

  useEffect(() => {
    if (ready) loadOverview(month);
  }, [ready, month, loadOverview]);

  useEffect(() => {
    if (ready) loadSessions(selected);
  }, [ready, selected, loadSessions]);

  const { cells, days } = calendarCells(month);
  const dayMinutes = sessions.reduce((sum, item) => sum + minutesOf(item.duration_seconds), 0);

  return (
    <Phone>
      <PageTitle>{t("tapaksuci.report")}</PageTitle>
      {!ready ? null : (
        <div className="flex flex-col gap-3.5 px-3">
          <div className="grid grid-cols-3 gap-2.5">
            {[
              [overview.summary.sessions, t("report.sessions")],
              [overview.summary.minutes, t("report.minutes")],
              [overview.summary.active_days, t("report.active_days")],
            ].map(([value, label]) => (
              <div key={String(label)} className="rounded-2xl bg-neutral-900 p-3">
                <p className="text-2xl font-bold">{value}</p>
                <p className="text-xs text-neutral-400">{label}</p>
              </div>
            ))}
          </div>

          <div className="rounded-3xl bg-neutral-900 px-2 pb-3 pt-2">
            <div className="flex items-center justify-between px-2 py-2">
              <button aria-label="Bulan sebelumnya" onClick={() => { setOverview(EMPTY); setMonth(shiftMonth(month, -1)); }}>
                <ChevronLeft />
              </button>
              <p className="text-lg font-bold">{monthTitle(month)}</p>
              <button aria-label="Bulan berikutnya" onClick={() => { setOverview(EMPTY); setMonth(shiftMonth(month, 1)); }}>
                <ChevronRight />
              </button>
            </div>
            <div className="grid grid-cols-7 text-center text-[13px] text-neutral-400">
              {days.map((day) => <span key={day} className="py-1">{day}</span>)}
            </div>
            <div className="grid grid-cols-7">
              {cells.map((cell) => {
                const isSelected = cell.date === selected;
                const isToday = cell.date === today;
                const count = overview.days?.[cell.date] ?? 0;
                return (
                  <button key={cell.date} onClick={() => setSelected(cell.date)} className="flex h-[42px] flex-col items-center justify-center">
                    <span className={`flex h-8 w-8 items-center justify-center rounded-full text-[15px] ${isSelected ? "bg-blue-600 font-bold text-white" : isToday ? "border-[1.5px] border-white font-bold" : cell.outside ? "text-neutral-500" : ""}`}>
                      {cell.day}
                    </span>
                    <span className={`mt-0.5 h-1 w-1 rounded-full ${count > 0 && !cell.outside ? "bg-blue-500" : "bg-transparent"}`} />
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex items-baseline justify-between">
            <p className="text-lg font-bold">{formatDayLabel(selected)}</p>
            {sessions.length > 0 ? (
              <p className="text-[13px] text-neutral-400">{t("report.day_summary", { sessions: sessions.length, minutes: dayMinutes })}</p>
            ) : null}
          </div>

          {loadingSessions ? (
            <div className="flex justify-center py-8">
              <div className="h-8 w-8 animate-spin rounded-full border-2 border-white/20 border-t-white" />
            </div>
          ) : sessions.length > 0 ? (
            <div className="flex flex-col gap-2.5">
              {sessions.map((item, idx) => {
                const minutes = minutesOf(item.duration_seconds);
                const statusKey =
                  item.review_status === "Approved"
                    ? "report.review_approved"
                    : item.review_status === "NeedsRevision"
                      ? "report.review_revision"
                      : "report.review_pending";
                const statusCls =
                  item.review_status === "Approved"
                    ? "bg-emerald-950 text-emerald-300"
                    : item.review_status === "NeedsRevision"
                      ? "bg-amber-950 text-amber-300"
                      : "bg-neutral-800 text-neutral-300";
                const hasProof = Boolean(item.proof_image_url || item.proof_video_url);
                return (
                  <button
                    key={`${item.id ?? item.training_id}-${idx}`}
                    type="button"
                    onClick={() => setSelectedSession(item)}
                    className="flex w-full items-center gap-3 rounded-2xl bg-neutral-900 p-3 text-left transition active:scale-[0.99]"
                  >
                    {item.training_image ? (
                      <img src={item.training_image} alt="" className="h-[60px] w-[60px] rounded-xl object-cover" />
                    ) : (
                      <span className="h-[60px] w-[60px] rounded-xl bg-blue-600" />
                    )}
                    <span className="min-w-0 flex-1 space-y-1 overflow-hidden">
                      <span className="flex flex-wrap items-center gap-1.5">
                        <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${statusCls}`}>
                          {t(statusKey)}
                        </span>
                        {hasProof ? (
                          <span className="rounded-full bg-blue-950 px-2 py-0.5 text-[10px] font-medium text-blue-300">
                            Ada Bukti
                          </span>
                        ) : null}
                      </span>
                      <span className="block truncate font-bold">{item.training_name}</span>
                      <span className="block text-[13px] text-neutral-400">
                        {formatTime(item.createdAt)}{minutes > 0 ? ` • ${minutes} ${t("exercise.mins")}` : ""}
                      </span>
                      {item.athlete_notes ? (
                        <span className="line-clamp-2 block break-words [overflow-wrap:anywhere] text-xs text-neutral-300">
                          {t("report.athlete_notes")}: “{item.athlete_notes}”
                        </span>
                      ) : null}
                      {item.coach_feedback ? (
                        <span className="line-clamp-2 block break-words [overflow-wrap:anywhere] text-xs text-amber-300">
                          {t("report.coach_feedback")}: “{item.coach_feedback}”
                        </span>
                      ) : null}
                    </span>
                    <span className="text-green-600">✓</span>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="flex flex-col items-center gap-3 py-6 text-center">
              <Dumbbell size={40} className="text-neutral-500" />
              <p className="text-neutral-300">{selected === today ? t("report.none_today") : t("report.none_day")}</p>
              {selected <= today ? (
                <Link href="/programs" className="rounded-full bg-white px-6 py-3 font-bold text-black">
                  {t("report.catalog")}
                </Link>
              ) : null}
            </div>
          )}
        </div>
      )}
      <TabBar />

      {selectedSession ? (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 sm:items-center sm:p-4"
          onClick={() => setSelectedSession(null)}
        >
          <div
            className="flex max-h-[88dvh] w-full max-w-[430px] flex-col overflow-hidden rounded-t-3xl bg-neutral-950 p-5 text-white sm:rounded-3xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 border-b border-neutral-800 pb-3">
              <div className="min-w-0 flex-1">
                <p className="text-xs font-bold text-blue-400">{t("report.detail_title")}</p>
                <h3 className="truncate text-lg font-bold">{selectedSession.training_name}</h3>
                <p className="text-xs text-neutral-400">
                  {formatTime(selectedSession.createdAt)}
                  {minutesOf(selectedSession.duration_seconds) > 0
                    ? ` • ${minutesOf(selectedSession.duration_seconds)} ${t("exercise.mins")}`
                    : ""}
                </p>
              </div>
              <button
                type="button"
                aria-label="Tutup detail sesi"
                onClick={() => setSelectedSession(null)}
                className="rounded-full bg-neutral-800 p-2 text-neutral-300 hover:text-white"
              >
                <X size={18} />
              </button>
            </div>

            <div className="mt-4 min-w-0 flex-1 space-y-3.5 overflow-x-hidden overflow-y-auto pr-0.5">
              <div>
                <span
                  className={`inline-block rounded-full px-3 py-1 text-xs font-bold ${
                    selectedSession.review_status === "Approved"
                      ? "bg-emerald-950 text-emerald-300"
                      : selectedSession.review_status === "NeedsRevision"
                        ? "bg-amber-950 text-amber-300"
                        : "bg-neutral-800 text-neutral-300"
                  }`}
                >
                  {t(
                    selectedSession.review_status === "Approved"
                      ? "report.review_approved"
                      : selectedSession.review_status === "NeedsRevision"
                        ? "report.review_revision"
                        : "report.review_pending"
                  )}
                </span>
              </div>

              {selectedSession.athlete_notes ? (
                <div className="max-h-48 overflow-x-hidden overflow-y-auto rounded-2xl bg-neutral-900 p-3.5">
                  <p className="text-xs font-bold text-neutral-400">{t("report.athlete_notes")}</p>
                  <p className="mt-1 whitespace-pre-wrap break-words [overflow-wrap:anywhere] text-sm leading-relaxed text-neutral-100">
                    {selectedSession.athlete_notes}
                  </p>
                </div>
              ) : null}

              {selectedSession.coach_feedback ? (
                <div className="max-h-48 overflow-x-hidden overflow-y-auto rounded-2xl bg-amber-950/50 p-3.5">
                  <p className="text-xs font-bold text-amber-300">{t("report.coach_feedback")}</p>
                  <p className="mt-1 whitespace-pre-wrap break-words [overflow-wrap:anywhere] text-sm leading-relaxed text-amber-100">
                    {selectedSession.coach_feedback}
                  </p>
                </div>
              ) : null}

              {selectedSession.proof_image_url ? (
                <div className="space-y-1.5">
                  <p className="text-xs font-bold text-neutral-300">{t("report.proof_photo")}</p>
                  <img
                    src={selectedSession.proof_image_url}
                    alt={`Bukti ${selectedSession.training_name}`}
                    className="max-h-64 w-full rounded-2xl bg-black object-contain"
                  />
                </div>
              ) : null}

              {selectedSession.proof_video_url ? (
                <div className="space-y-1.5">
                  <p className="text-xs font-bold text-neutral-300">{t("report.proof_video")}</p>
                  <video
                    src={selectedSession.proof_video_url}
                    controls
                    playsInline
                    preload="metadata"
                    className="max-h-64 w-full rounded-2xl bg-black"
                  />
                </div>
              ) : null}

              {!selectedSession.proof_image_url && !selectedSession.proof_video_url ? (
                <div className="rounded-2xl bg-neutral-900 p-4 text-center text-xs text-neutral-400">
                  {t("report.no_proof")}
                </div>
              ) : null}
            </div>

            <Link
              href={`/trainings/${selectedSession.training_id}${
                selectedSession.program_id
                  ? `?programId=${selectedSession.program_id}${
                      selectedSession.program_schedule_id ? `&scheduleId=${selectedSession.program_schedule_id}` : ""
                    }`
                  : ""
              }`}
              onClick={() => setSelectedSession(null)}
              className="mt-4 block w-full rounded-full bg-white py-3 text-center text-sm font-bold text-black"
            >
              {selectedSession.review_status === "NeedsRevision"
                ? t("report.reupload_exercise")
                : t("report.open_exercise")}
            </Link>
          </div>
        </div>
      ) : null}
    </Phone>
  );
}
