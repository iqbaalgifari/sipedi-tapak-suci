"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Calendar, ChevronRight, Dumbbell, Flame, Clock, Search, Sun } from "lucide-react";
import { BellButton, OfflineBanner, Phone, ScreenLoader, TabBar, useRequireAuth } from "@/components/chrome";
import { PERIOD_LABEL, SLOT_COLORS, t } from "@/lib/strings";
import { authRepository, martialArtRepository, notificationRepository } from "@/lib/repositories";
import { setUnreadCount, useUnreadCount } from "@/lib/unread";

export default function HomePage() {
  const ready = useRequireAuth();
  const unread = useUnreadCount();
  const [loading, setLoading] = useState(true);
  const [profile, setProfile] = useState<any>(null);
  const [progress, setProgress] = useState<any>(null);
  const [stats, setStats] = useState({ streak: 0, weekly_minutes: 0 });
  const [schedules, setSchedules] = useState<any[]>([]);
  const [programs, setPrograms] = useState<any[]>([]);
  const isSunday = new Date().getDay() === 0;

  const load = useCallback(async () => {
    try {
      const [profileRes, progressRes, statsRes, schedulesRes, programsRes, unreadRes] =
        await Promise.allSettled([
          authRepository.GetProfile(),
          martialArtRepository.GetInProgressTraining(),
          martialArtRepository.GetHomeStats(),
          martialArtRepository.GetMyTodaySchedules(),
          martialArtRepository.GetMyPrograms(),
          notificationRepository.GetUnreadCount(),
        ]);
      if (profileRes.status === "fulfilled" && profileRes.value?.status === 200) setProfile(profileRes.value.data);
      if (progressRes.status === "fulfilled" && progressRes.value?.status === 200) setProgress(progressRes.value.data);
      if (statsRes.status === "fulfilled" && statsRes.value?.status === 200) setStats(statsRes.value.data);
      if (schedulesRes.status === "fulfilled" && schedulesRes.value?.status === 200) setSchedules(schedulesRes.value.data ?? []);
      if (programsRes.status === "fulfilled" && programsRes.value?.status === 200) setPrograms(programsRes.value.data ?? []);
      if (unreadRes.status === "fulfilled" && unreadRes.value?.status === 200) setUnreadCount(unreadRes.value.data?.unread_count ?? 0);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (ready) load();
  }, [ready, load]);

  if (!ready || loading) {
    return (
      <Phone>
        <ScreenLoader />
      </Phone>
    );
  }

  const done = progress?.completed_count ?? 0;
  const total = progress?.total_count ?? progress?.exercises?.length ?? 0;
  const ratio = total > 0 ? Math.min(done / total, 1) : 0;

  return (
    <Phone>
      <div className="sticky top-0 z-20 flex items-center justify-between bg-black px-5 py-4">
        <div>
          <p className="text-sm text-neutral-400">{t("home.greeting")} {profile?.username}</p>
          <p className="text-xl font-bold uppercase">{t("tapaksuci.home_workout")}</p>
        </div>
        <BellButton count={unread} />
      </div>
      <div className="flex flex-col gap-5 pb-6">
        <OfflineBanner />
        <div className="px-3">
          <Link href="/search" className="flex items-center gap-3 rounded-full bg-neutral-900 p-4 text-neutral-300">
            <Search size={22} />
            {t("home.search_trainings")}
          </Link>
        </div>

        {progress ? (
          <div className="px-3">
            <div className="rounded-[22px] bg-gradient-to-br from-blue-600 to-blue-900 p-4">
              <p className="text-xs font-bold tracking-widest text-blue-200">{t("home.continue_training").toUpperCase()}</p>
              <div className="mt-2 flex items-center justify-between gap-3">
                <div>
                  <p className="text-xl font-bold">{progress.training_name}</p>
                  <p className="text-sm text-blue-100">{t("home.exercises_done", { done, total })}</p>
                </div>
                <Link href="/unfinished" className="rounded-full bg-white px-4 py-2.5 text-sm font-bold text-blue-900">
                  {t("home.continue")}
                </Link>
              </div>
              <div className="mt-3 h-1.5 rounded-full bg-white/25">
                <div className="h-1.5 rounded-full bg-white" style={{ width: `${ratio * 100}%` }} />
              </div>
            </div>
          </div>
        ) : null}

        <div className="grid grid-cols-2 gap-2.5 px-3">
          <div className="rounded-2xl bg-neutral-900 p-3">
            <Flame size={18} color="#ef4444" />
            <p className="text-[22px] font-bold">{t("home.days", { count: stats.streak })}</p>
            <p className="text-xs text-neutral-400">{t("home.streak")}</p>
          </div>
          <div className="rounded-2xl bg-neutral-900 p-3">
            <Clock size={18} />
            <p className="text-[22px] font-bold">{t("home.minutes", { count: stats.weekly_minutes })}</p>
            <p className="text-xs text-neutral-400">{t("home.this_week")}</p>
          </div>
        </div>

        <section className="flex flex-col gap-2.5 px-3">
          <h2 className="text-lg font-bold">{t("home.today_schedule")}</h2>
          {isSunday ? (
            <div className="flex items-center gap-3 rounded-2xl bg-neutral-900 p-4">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-100"><Sun size={22} color="#d97706" /></span>
              <div>
                <p className="font-bold">{t("home.sunday_holiday")}</p>
                <p className="text-sm text-neutral-400">{t("home.sunday_holiday_desc")}</p>
              </div>
            </div>
          ) : schedules.length === 0 ? (
            <div className="flex items-center gap-2.5 rounded-2xl bg-neutral-900 p-4 text-sm text-neutral-400">
              <Calendar size={20} />
              {t("home.no_schedule_today")}
            </div>
          ) : (
            schedules.map((session) => {
              const slot = SLOT_COLORS[session.slot] ?? SLOT_COLORS.Pagi;
              const training = session.training;
              const href = training
                ? `/trainings/${training.id}?programId=${session.program_id}&scheduleId=${session.id}`
                : "#";
              return (
                <Link key={session.id} href={href} className="flex items-center gap-3 rounded-2xl bg-neutral-900 p-3">
                  {training?.training_image ? (
                    <img src={training.training_image} alt="" className="h-16 w-16 rounded-[14px] object-cover" />
                  ) : (
                    <span className="flex h-16 w-16 items-center justify-center rounded-[14px] bg-blue-600"><Dumbbell /></span>
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 text-xs text-neutral-400">
                      <span className="rounded-full px-2 py-0.5 font-bold" style={{ background: slot.bg, color: slot.text }}>{session.slot}</span>
                      {session.start_time} - {session.end_time} WIB
                    </div>
                    <p className="truncate font-bold">{training?.training_name ?? "Sesi Latihan"}</p>
                    {session.session_focus ? (
                      <p className="truncate text-xs font-medium text-blue-400">
                        {t("program.focus_label")}: {session.session_focus}
                      </p>
                    ) : null}
                    <p className="truncate text-xs text-neutral-400">
                      {session.program_name}
                      {session.class_name ? ` • ${session.class_name}` : ""}
                      {session.age_group_name ? ` (${session.age_group_name})` : ""}
                    </p>
                    {session.notes ? (
                      <p className="truncate text-[11px] text-neutral-300">
                        {t("program.instruction_label")}: {session.notes}
                      </p>
                    ) : null}
                  </div>
                  <ChevronRight size={20} className="text-neutral-400" />
                </Link>
              );
            })
          )}
        </section>

        <section className="flex flex-col gap-2.5 px-3">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold">{t("home.my_programs")}</h2>
            {programs.length > 0 ? <Link href="/programs" className="text-sm font-medium text-blue-400">{t("home.see_all")}</Link> : null}
          </div>
          {programs.length === 0 ? (
            <div className="rounded-2xl bg-neutral-900 p-4 text-sm text-neutral-400">{t("home.no_programs")}</div>
          ) : (
            programs.slice(0, 3).map((prog) => (
              <Link key={prog.id} href={`/programs/${prog.id}`} className="flex items-center justify-between rounded-2xl bg-neutral-900 p-4">
                <div className="min-w-0">
                  <div className="mb-1 flex items-center gap-1.5">
                    <span className="rounded-full bg-blue-900 px-2 py-0.5 text-[11px] font-bold text-blue-300">
                      {PERIOD_LABEL[prog.period_type] ?? prog.period_type}
                    </span>
                    <span className="truncate text-xs text-neutral-400">
                      {prog.class?.class_name} ({prog.class?.class_type})
                      {prog.age_group?.age_group_name ? ` • ${prog.age_group.age_group_name}` : ""}
                    </span>
                  </div>
                  <p className="truncate font-bold">{prog.program_name}</p>
                  <p className="text-xs text-neutral-400">
                    {prog.start_date} s/d {prog.end_date} • {t("program.sessions_count", { count: prog.total_schedules ?? 0 })}
                  </p>
                </div>
                <ChevronRight className="text-neutral-400" />
              </Link>
            ))
          )}
        </section>

        <section className="px-3">
          <Link href="/trainings" className="flex items-center justify-between rounded-2xl bg-neutral-900 p-4">
            <div>
              <p className="text-[15px] font-bold">{t("home.featured_trainings")}</p>
              <p className="text-xs text-neutral-400">{t("home.view_all_trainings")}</p>
            </div>
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-600/20 text-blue-400">
              <Dumbbell size={20} />
            </span>
          </Link>
        </section>
      </div>
      <TabBar />
    </Phone>
  );
}
