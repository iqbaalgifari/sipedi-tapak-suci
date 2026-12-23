"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { AlertCircle, Check, ChevronRight, Dumbbell, Sun } from "lucide-react";
import { Phone, ScreenLoader, StackHeader, showToast, useRequireAuth } from "@/components/chrome";
import { enumerateDates, formatDateId } from "@/lib/format";
import { martialArtRepository } from "@/lib/repositories";
import { PERIOD_LABEL, SLOT_COLORS, t } from "@/lib/strings";

const ATTENDANCE_STYLES: Record<string, string> = {
  Hadir: "bg-teal-950 text-teal-300",
  Izin: "bg-sky-950 text-sky-300",
  Sakit: "bg-amber-950 text-amber-300",
  Alfa: "bg-rose-950 text-rose-300",
};

export default function ProgramDetailPage() {
  const ready = useRequireAuth();
  const params = useParams<{ id: string }>();
  const programId = params.id;
  const [loading, setLoading] = useState(true);
  const [program, setProgram] = useState<any>(null);
  const [isEnrolled, setIsEnrolled] = useState(true);
  const [enrolling, setEnrolling] = useState(false);
  const [schedules, setSchedules] = useState<any[]>([]);
  const [selectedWeek, setSelectedWeek] = useState(0);

  const load = useCallback(async () => {
    if (!programId) {
      setLoading(false);
      return;
    }
    try {
      const res = await martialArtRepository.GetMyProgramSchedules(programId);
      if (res?.status === 200 && res.data) {
        setProgram(res.data.program);
        setIsEnrolled(res.data.is_enrolled !== false);
        setSchedules(res.data.schedules ?? []);
      }
    } finally {
      setLoading(false);
    }
  }, [programId]);

  const handleEnroll = async () => {
    setEnrolling(true);
    try {
      const res = await martialArtRepository.EnrollPublicProgram(programId);
      showToast("success", t("toast.success"), res?.message || t("program.enroll_success"));
      await load();
    } catch (err: any) {
      showToast("error", t("toast.error"), err?.response?.data?.message || err?.message || "Gagal mendaftar ke jurnal.");
    } finally {
      setEnrolling(false);
    }
  };

  useEffect(() => {
    if (ready) load();
  }, [ready, load]);

  const byDate = schedules.reduce((acc: Record<string, any[]>, session) => {
    const key = session.schedule_date;
    acc[key] = acc[key] ? [...acc[key], session] : [session];
    return acc;
  }, {});

  return (
    <Phone pad={false}>
      <StackHeader title={t("header.program")} />
      {!ready || loading ? (
        <ScreenLoader />
      ) : !program ? (
        <div className="flex flex-col items-center gap-2 px-6 py-24 text-center">
          <AlertCircle size={44} className="text-red-600" />
          <p className="text-lg font-bold">Jurnal tidak ditemukan</p>
        </div>
      ) : (
        <div className="flex flex-col gap-4 px-3.5 pb-16">
          <div className="flex flex-col gap-2 rounded-3xl bg-blue-600 p-5">
            <div className="flex flex-wrap gap-1.5">
              <span className="rounded-full bg-white/20 px-2.5 py-0.5 text-[11px] font-bold">
                {PERIOD_LABEL[program.period_type] ?? program.period_type}
              </span>
              {program.is_public ? (
                <span className="rounded-full bg-white/20 px-2.5 py-0.5 text-[11px] font-bold">
                  {t("program.public_badge")}
                </span>
              ) : null}
              {program.class?.class_name ? (
                <span className="rounded-full bg-white/20 px-2.5 py-0.5 text-[11px] font-medium">
                  {program.class.class_name} ({program.class.class_type})
                </span>
              ) : null}
              {program.class ? (
                <span className="rounded-full bg-white/20 px-2.5 py-0.5 text-[11px] font-medium">
                  {program.age_group?.age_group_name ?? t("program.all_categories")}
                </span>
              ) : null}
              {program.weight_class ? (
                <span className="rounded-full bg-white/20 px-2.5 py-0.5 text-[11px] font-medium">
                  {program.weight_class.weight_class_name} ({Number(program.weight_class.min_weight_kg)}–{Number(program.weight_class.max_weight_kg)} kg)
                </span>
              ) : null}
              {program.seni_category ? (
                <span className="rounded-full bg-white/20 px-2.5 py-0.5 text-[11px] font-medium">
                  {program.seni_category.category_name}
                </span>
              ) : null}
            </div>
            <h2 className="text-[22px] font-bold">{program.program_name}</h2>
            {program.program_description ? <p className="text-sm text-blue-100">{program.program_description}</p> : null}
            <p className="text-[13px] font-medium text-blue-200">
              Periode: {program.start_date} s/d {program.end_date}
            </p>
            {program.is_public && !isEnrolled ? (
              <div className="mt-2 rounded-2xl bg-black/20 p-3">
                <p className="mb-2 text-xs text-blue-100">{t("program.enroll_notice")}</p>
                <button
                  type="button"
                  disabled={enrolling}
                  onClick={handleEnroll}
                  className="w-full rounded-full bg-white px-4 py-2.5 text-xs font-bold text-blue-700 disabled:opacity-60"
                >
                  {enrolling ? t("program.enrolling") : t("program.enroll_btn")}
                </button>
              </div>
            ) : null}
          </div>

          {(() => {
            const dateList = enumerateDates(program.start_date, program.end_date);
            const totalWeeks = Math.ceil(dateList.length / 7);
            const visibleDates =
              selectedWeek > 0 && selectedWeek <= totalWeeks
                ? dateList.slice((selectedWeek - 1) * 7, selectedWeek * 7)
                : dateList;

            return (
              <>
                <div className="flex items-center justify-between">
                  <h3 className="text-lg font-bold">{t("program.schedule_title")}</h3>
                  {totalWeeks > 1 ? (
                    <span className="text-xs text-neutral-400">{totalWeeks} minggu</span>
                  ) : null}
                </div>

                {totalWeeks > 1 ? (
                  <div className="flex gap-2 overflow-x-auto pb-1">
                    <button
                      type="button"
                      onClick={() => setSelectedWeek(0)}
                      className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
                        selectedWeek === 0 ? "bg-blue-600 text-white" : "bg-neutral-900 text-neutral-300"
                      }`}
                    >
                      Semua ({dateList.length} hari)
                    </button>
                    {Array.from({ length: totalWeeks }, (_, idx) => idx + 1).map((weekNum) => (
                      <button
                        key={weekNum}
                        type="button"
                        onClick={() => setSelectedWeek(weekNum)}
                        className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
                          selectedWeek === weekNum ? "bg-blue-600 text-white" : "bg-neutral-900 text-neutral-300"
                        }`}
                      >
                        Minggu {weekNum}
                      </button>
                    ))}
                  </div>
                ) : null}

                {visibleDates.map((dateStr) => {
                  const isSunday = new Date(`${dateStr}T12:00:00Z`).getUTCDay() === 0;
                  const daySessions = byDate[dateStr] ?? [];
                  if (isSunday) {
                    return (
                      <div key={dateStr} className="flex items-center justify-between rounded-2xl bg-neutral-900 p-4">
                        <div>
                          <p className="font-bold">{formatDateId(dateStr)}</p>
                          <p className="text-[13px] font-medium text-amber-500">{t("program.sunday_label")}</p>
                        </div>
                        <Sun size={22} className="text-amber-500" />
                      </div>
                    );
                  }
                  if (daySessions.length === 0) return null;
                  return (
                    <div key={dateStr} className="flex flex-col gap-2">
                      <p className="font-bold text-neutral-200">{formatDateId(dateStr)}</p>
                      {daySessions.map((session: any) => {
                        const slot = SLOT_COLORS[session.slot] ?? SLOT_COLORS.Pagi;
                        const training = session.training;
                        const href = training
                          ? `/trainings/${training.id}?programId=${programId}&scheduleId=${session.id}`
                          : "";
                        const body = (
                          <>
                            {training?.training_image ? (
                              <img src={training.training_image} alt="" className="h-16 w-16 rounded-[14px] object-cover" />
                            ) : (
                              <span className="flex h-16 w-16 items-center justify-center rounded-[14px] bg-blue-600">
                                <Dumbbell size={26} />
                              </span>
                            )}
                            <div className="min-w-0 flex-1 overflow-hidden">
                              <div className="flex flex-wrap items-center gap-1.5 text-xs text-neutral-400">
                                <span className="rounded-full px-2 py-0.5 font-bold" style={{ background: slot.bg, color: slot.text }}>
                                  {session.slot}
                                </span>
                                {session.start_time} - {session.end_time} WIB
                                {session.my_attendance ? (
                                  <span
                                    className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                                      ATTENDANCE_STYLES[session.my_attendance.status] ?? ATTENDANCE_STYLES.Hadir
                                    }`}
                                  >
                                    Absen: {session.my_attendance.status}
                                  </span>
                                ) : null}
                              </div>
                              <p className="truncate font-bold">{training?.training_name ?? "Sesi Latihan"}</p>
                              <p className="text-xs text-neutral-400">
                                {training?.estimated_minutes != null ? `${training.estimated_minutes} mnt • ` : ""}
                                {training?.exercise_count ?? 0} gerakan
                              </p>
                              {session.session_focus ? (
                                <p className="line-clamp-2 break-words [overflow-wrap:anywhere] text-xs font-medium text-blue-400">
                                  {t("program.focus_label")}: {session.session_focus}
                                </p>
                              ) : null}
                              {session.notes ? (
                                <p className="line-clamp-2 break-words [overflow-wrap:anywhere] text-xs text-neutral-300">
                                  {t("program.instruction_label")}: {session.notes}
                                </p>
                              ) : null}
                              {session.coach_evaluation ? (
                                <p className="line-clamp-2 break-words [overflow-wrap:anywhere] text-xs text-amber-400">
                                  {t("program.evaluation_label")}: {session.coach_evaluation}
                                </p>
                              ) : null}
                              {session.latest_review && session.latest_review.review_status !== "Pending" ? (
                                <p
                                  className={`line-clamp-2 break-words [overflow-wrap:anywhere] text-[11px] font-medium ${
                                    session.latest_review.review_status === "Approved" ? "text-emerald-400" : "text-amber-300"
                                  }`}
                                >
                                  {session.latest_review.review_status === "Approved"
                                    ? t("report.review_approved")
                                    : t("report.review_revision")}
                                  {session.latest_review.coach_feedback ? `: ${session.latest_review.coach_feedback}` : ""}
                                </p>
                              ) : null}
                            </div>
                            {session.completed ? (
                              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-green-100 text-green-700">
                                <Check size={18} />
                              </span>
                            ) : (
                              <ChevronRight size={20} className="text-neutral-400" />
                            )}
                          </>
                        );
                        const className = "flex items-center gap-3 rounded-2xl bg-neutral-900 p-3";
                        return href && isEnrolled ? (
                          <Link key={session.id} href={href} className={className}>{body}</Link>
                        ) : (
                          <div key={session.id} className={className}>{body}</div>
                        );
                      })}
                    </div>
                  );
                })}
              </>
            );
          })()}
          {schedules.length === 0 ? (
            <div className="rounded-2xl bg-neutral-900 p-6 text-center text-sm text-neutral-400">{t("program.no_schedule")}</div>
          ) : null}
        </div>
      )}
    </Phone>
  );
}
