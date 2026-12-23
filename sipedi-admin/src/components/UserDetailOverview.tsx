import { useCallback, useMemo, useState } from "react";
import { Link, useLocation, useParams, useSearchParams } from "react-router-dom";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Award, CalendarRange, Check, Clock, Flame, Power, Timer, Trophy, type LucideIcon } from "lucide-react";
import Avatar from "@/components/ui/Avatar";
import Breadcrumb from "@/components/ui/Breadcrumb";
import DateRangePicker from "@/components/ui/DateRangePicker";
import { DetailError, DetailSkeleton } from "@/components/ui/PageState";
import UserCompletedList from "@/components/UserCompletedList";
import { invalidateCoaching } from "@/hooks/useCoaching";
import { useUserProfile } from "@/hooks/useUserData";
import type { ApiError } from "@/repository/AuthRepository";
import { DashboardRepository, type UserStats } from "@/repository/DashboardRepository";
import { diffDaysInclusive, isValidYmd, type DateRangeValue } from "@/utils/dateRange";
import { compactMinutes, formatDate, formatMinutes, formatShortDate, timeAgo } from "@/utils/format";

const DAY_LABELS = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"] as const;
const MAX_RANGE_DAYS = 31;

function StatTile({ icon: Icon, label, value, hint }: { icon: LucideIcon; label: string; value: string; hint?: string }) {
  return (
    <div className="rounded-2xl bg-white/10 p-5 backdrop-blur">
      <div className="flex items-center justify-between">
        <span className="flex size-9 items-center justify-center rounded-full bg-white/15">
          <Icon size={16} />
        </span>
        <p className="text-xs tracking-wide text-white/70">{label}</p>
      </div>
      <p className="mt-4 text-2xl font-bold sm:text-3xl">{value}</p>
      {hint && <p className="mt-1 text-xs text-white/60">{hint}</p>}
    </div>
  );
}

interface ChartBar {
  key: string;
  label: string;
  showLabel: boolean;
  minutes: number;
  highlight: boolean;
  tooltip: string;
}

function shouldShowDailyLabel(index: number, total: number): boolean {
  if (total <= 10) return true;
  if (total <= 20) return index % 2 === 0 || index === total - 1;
  if (index === 0 || index === total - 1) return true;
  return index % 5 === 0 && total - 1 - index >= 3;
}

function TrainingChart({ stats, fetching }: { stats: UserStats; fetching: boolean }) {
  const { weekly, totalSessions, range, daily, hourly } = stats;

  let title = "Waktu latihan per minggu";
  let hint = `${weekly.length} minggu terakhir, setiap minggu dimulai hari Senin`;
  let emptyText = "Belum ada waktu latihan yang tercatat.";
  let bars: ChartBar[];

  if (range?.mode === "day" && hourly) {
    title = "Waktu latihan per jam";
    hint = `${formatDate(range.startDate)} · 24 jam`;
    emptyText = "Tidak ada waktu latihan tercatat pada tanggal ini.";
    bars = hourly.map((h) => ({
      key: h.label,
      label: h.label.slice(0, 2),
      showLabel: h.hour % 3 === 0 || h.hour === 23,
      minutes: h.minutes,
      highlight: h.minutes > 0,
      tooltip: `${h.label}: ${formatMinutes(h.minutes)}, ${h.sessions} sesi`,
    }));
  } else if (range?.mode === "range" && daily) {
    title = "Waktu latihan per hari";
    hint = `${formatShortDate(range.startDate)} – ${formatDate(range.endDate)} · ${range.daysCount} hari`;
    emptyText = "Tidak ada waktu latihan tercatat dalam rentang tanggal ini.";
    bars = daily.map((d, i) => ({
      key: d.date,
      label: formatShortDate(d.date),
      showLabel: shouldShowDailyLabel(i, daily.length),
      minutes: d.minutes,
      highlight: d.minutes > 0,
      tooltip: `${formatShortDate(d.date)}: ${formatMinutes(d.minutes)}, ${d.sessions} sesi`,
    }));
  } else {
    bars = weekly.map((w, i) => ({
      key: w.weekStart,
      label: formatShortDate(w.weekStart),
      showLabel: true,
      minutes: w.minutes,
      highlight: i === weekly.length - 1,
      tooltip: `Minggu ${formatShortDate(w.weekStart)}: ${formatMinutes(w.minutes)}, ${w.sessions} sesi`,
    }));
  }

  const max = Math.max(...bars.map((b) => b.minutes), 0);
  const dense = bars.length > 14;

  return (
    <section className={`min-w-0 rounded-3xl bg-white p-6 shadow-sm transition-opacity ${fetching ? "opacity-70" : "opacity-100"}`}>
      <h2 className="font-semibold">{title}</h2>
      <p className="text-xs text-slate-400">{hint}</p>

      {totalSessions === 0 ? (
        <p className="py-16 text-center text-sm text-slate-400">{emptyText}</p>
      ) : (
        <div className={`mt-6 flex h-52 items-end ${dense ? "gap-1 sm:gap-1.5" : "gap-2 sm:gap-3"}`}>
          {bars.map((b) => {
            const pct = max ? (b.minutes / max) * 100 : 0;

            return (
              <div
                key={b.key}
                title={b.tooltip}
                className="flex h-full min-w-0 flex-1 flex-col items-center gap-2"
              >
                <span className={`h-4 whitespace-nowrap font-medium text-slate-500 ${dense ? "text-[9px]" : "text-[10px]"}`}>
                  {b.minutes > 0 ? compactMinutes(b.minutes) : ""}
                </span>
                <div className="relative w-full flex-1">
                  <div
                    className={`absolute inset-x-0 bottom-0 rounded-t-xl ${
                      b.highlight
                        ? ""
                        : b.minutes > 0
                          ? "bg-linear-to-t from-slate-300 to-slate-200"
                          : "bg-slate-100"
                    }`}
                    style={{
                      height: `${b.minutes > 0 ? Math.max(pct, 6) : 2}%`,
                      ...(b.highlight
                        ? {
                            backgroundImage:
                              "linear-gradient(to top, var(--admin-chart-bar), color-mix(in srgb, var(--admin-chart-bar) 70%, #ffffff))",
                          }
                        : {}),
                    }}
                  />
                </div>
                <span
                  className={`h-4 whitespace-nowrap text-[10px] ${
                    b.highlight ? "font-semibold text-slate-700" : "text-slate-400"
                  }`}
                >
                  {b.showLabel ? b.label : ""}
                </span>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}

function StreakCard({ stats }: { stats: UserStats }) {
  const { streak, longestStreak, weekDays } = stats;

  return (
    <section className="admin-hero-card rounded-3xl bg-linear-to-b from-neutral-800 to-black p-6 text-center text-white">
      <h2 className="text-lg font-medium">Konsistensi Latihan</h2>
      <p className="mt-1 text-xs text-white/60">Hari berturut-turut menyelesaikan latihan</p>

      <div className="mt-5 flex items-center justify-center gap-2">
        <Flame size={36} className={streak > 0 ? "text-amber-400" : "text-white/30"} />
        <span className="text-5xl font-bold">{streak}</span>
      </div>
      <p className="text-sm text-white/70">hari</p>

      <div className="mt-6 flex justify-between gap-1">
        {weekDays.map((d, i) => (
          <div key={d.date} className="flex flex-col items-center gap-1.5">
            <span
              title={d.date}
              className={`flex size-8 items-center justify-center rounded-full ${
                d.trained
                  ? "bg-teal-400 text-white"
                  : d.isToday
                    ? "border border-white/60"
                    : d.isFuture
                      ? "border border-dashed border-white/15"
                      : "bg-white/10"
              }`}
            >
              {d.trained && <Check size={14} />}
            </span>
            <span className={`text-[10px] ${d.isToday ? "font-semibold text-white" : "text-white/50"}`}>
              {DAY_LABELS[i]}
            </span>
          </div>
        ))}
      </div>

      <p className="mt-6 text-xs text-white/60">
        Rekor terpanjang: <span className="font-semibold text-white">{longestStreak} hari</span>
      </p>
    </section>
  );
}

const UserDetailOverview = () => {
  const { userId = "" } = useParams();
  const location = useLocation();
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();
  const [selectedProgramId, setSelectedProgramId] = useState("");
  const backTo = (location.state as { from?: string } | null)?.from ?? "/daftar-pengguna";

  const dateFilter = useMemo<DateRangeValue | null>(() => {
    const rawFrom = searchParams.get("from");
    const rawTo = searchParams.get("to");
    if (!rawFrom && !rawTo) return null;
    const startDate = rawFrom ?? rawTo;
    const endDate = rawTo ?? rawFrom;
    if (!isValidYmd(startDate) || !isValidYmd(endDate)) return null;
    if (startDate > endDate) return null;
    if (diffDaysInclusive(startDate, endDate) > MAX_RANGE_DAYS) return null;
    return { startDate, endDate };
  }, [searchParams]);

  const handleDateChange = useCallback(
    (next: DateRangeValue | null) => {
      setSearchParams(
        (prev) => {
          const updated = new URLSearchParams(prev);
          if (next) {
            updated.set("from", next.startDate);
            updated.set("to", next.endDate);
          } else {
            updated.delete("from");
            updated.delete("to");
          }
          return updated;
        },
        { replace: true }
      );
    },
    [setSearchParams]
  );

  const { data, isPending, isError, isFetching, error, refetch } = useUserProfile(userId, {
    ...(dateFilter ?? {}),
    ...(selectedProgramId ? { programId: selectedProgramId } : {}),
  });

  const toggleStatus = useMutation<unknown, ApiError, "Active" | "Inactive">({
    mutationFn: (nextStatus) => DashboardRepository.updateStatus(userId, nextStatus),
    onSuccess: () => invalidateCoaching(queryClient),
  });

  if (isPending) return <DetailSkeleton />;
  if (isError) {
    return (
      <DetailError
        error={error}
        notFound="Pengguna tidak ditemukan."
        backTo={backTo}
        backLabel="Kembali ke daftar pengguna"
        onRetry={() => refetch()}
      />
    );
  }

  const { user, classes, programs, stats } = data;
  const isActive = user.activation_status === "Active";
  const activeRange = stats.range;
  const completedHint = activeRange
    ? activeRange.mode === "day"
      ? formatDate(activeRange.startDate)
      : `${formatShortDate(activeRange.startDate)} – ${formatDate(activeRange.endDate)}`
    : "Latihan yang selesai";
  const totalTimeHint = activeRange
    ? activeRange.mode === "day"
      ? "Pada tanggal terpilih"
      : "Dalam rentang terpilih"
    : "Sepanjang waktu";

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <Breadcrumb items={[{ label: "Pengguna", to: backTo }, { label: user.username }]} />
        <div className="flex flex-wrap items-center gap-2">
          {programs.length > 0 && (
            <select
              value={selectedProgramId}
              onChange={(e) => setSelectedProgramId(e.target.value)}
              className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 outline-none focus:border-black"
            >
              <option value="">Semua Jurnal</option>
              {programs.map((p) => (
                <option key={p.program_id} value={p.program_id}>
                  {p.program_name}
                </option>
              ))}
            </select>
          )}
          <DateRangePicker
            value={dateFilter}
            onChange={handleDateChange}
            maxDays={MAX_RANGE_DAYS}
            trainedDates={stats.trainedDates}
          />
        </div>
      </div>

      {/* Hero */}
      <section className="admin-hero-card relative overflow-hidden rounded-3xl bg-linear-to-br from-neutral-800 to-black p-6 text-white sm:p-8">
        <div
          className="pointer-events-none absolute -right-16 top-1/2 size-72 -translate-y-1/2 rounded-full opacity-90"
          style={{
            background:
              "radial-gradient(circle at 30% 30%, color-mix(in srgb, var(--admin-hero-text) 20%, var(--admin-hero-from)), var(--admin-hero-to) 65%)",
          }}
        />

        <div className="relative flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
            <Avatar
              image={user.image}
              name={user.username}
              className="size-24 rounded-3xl text-3xl ring-4 ring-white/10 sm:size-28"
            />

            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <p className="text-sm text-white/70">Atlet / Pengguna</p>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                    isActive ? "bg-teal-400/20 text-teal-300" : "bg-rose-400/20 text-rose-300"
                  }`}
                >
                  {isActive ? "Aktif" : "Nonaktif"}
                </span>
              </div>
              <h1 className="mt-1 break-words text-2xl font-bold sm:text-4xl">{user.username}</h1>
              <p className="mt-2 break-all text-sm text-white/70">{user.email ?? "Tidak ada email"}</p>
              <div className="mt-4 flex flex-wrap gap-2">
                <span className="rounded-full bg-white/10 px-3 py-1 text-xs">
                  Terdaftar {formatDate(user.createdAt)}
                </span>
                <span className="rounded-full bg-white/10 px-3 py-1 text-xs">
                  {stats.lastActiveAt ? `Terakhir berlatih ${timeAgo(stats.lastActiveAt)}` : "Belum pernah berlatih"}
                </span>
              </div>
            </div>
          </div>

          <button
            type="button"
            disabled={toggleStatus.isPending}
            onClick={() => toggleStatus.mutate(isActive ? "Inactive" : "Active")}
            className={`inline-flex shrink-0 items-center gap-2 self-start rounded-full px-4 py-2 text-xs font-medium transition sm:self-center ${
              isActive
                ? "border border-white/25 text-white hover:bg-rose-500 hover:border-rose-500"
                : "bg-teal-400 text-black hover:bg-teal-300"
            }`}
          >
            <Power size={14} />
            {isActive ? "Nonaktifkan Akun" : "Aktifkan Akun"}
          </button>
        </div>

        <div className="relative mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatTile
            icon={Flame}
            label="STREAK SAAT INI"
            value={`${stats.streak} hari`}
            hint={`Terpanjang: ${stats.longestStreak} hari`}
          />
          <StatTile icon={Clock} label="MINGGU INI" value={formatMinutes(stats.thisWeekMinutes)} hint="Senin sampai Minggu" />
          <StatTile icon={Trophy} label="SELESAI" value={String(stats.totalSessions)} hint={completedHint} />
          <StatTile icon={Timer} label="TOTAL WAKTU" value={formatMinutes(stats.totalMinutes)} hint={totalTimeHint} />
        </div>
      </section>

      {/* Keanggotaan Kelas & Program */}
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-3xl bg-white p-6 shadow-sm">
          <div className="flex items-center gap-2">
            <Award size={18} className="text-slate-700" />
            <h2 className="font-semibold text-slate-900">Kelas & Golongan Umur</h2>
          </div>
          {classes.length === 0 ? (
            <p className="mt-4 text-xs text-slate-400">Pengguna ini belum terdaftar pada kelas mana pun.</p>
          ) : (
            <div className="mt-4 flex flex-wrap gap-2">
              {classes.map((c) => (
                <Link
                  key={`${c.class_id}-${c.age_group_id}`}
                  to={`/detail-kelas/${c.class_id}`}
                  className="inline-flex items-center gap-2 rounded-2xl border border-slate-200 px-3.5 py-2 text-xs transition hover:bg-slate-50"
                >
                  <span className="font-semibold text-slate-900">{c.class_name}</span>
                  <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] text-slate-600">{c.class_type}</span>
                  <span className="text-slate-500">· {c.age_group_name}</span>
                  {c.weight_class_name && (
                    <span className="rounded-full bg-teal-50 px-2 py-0.5 text-[10px] font-medium text-teal-700">
                      {c.weight_class_name} ({c.min_weight_kg}–{c.max_weight_kg} kg)
                    </span>
                  )}
                  {c.seni_category_name && (
                    <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-medium text-amber-700">
                      {c.seni_category_name}
                    </span>
                  )}
                </Link>
              ))}
            </div>
          )}
        </section>

        <section className="rounded-3xl bg-white p-6 shadow-sm">
          <div className="flex items-center gap-2">
            <CalendarRange size={18} className="text-slate-700" />
            <h2 className="font-semibold text-slate-900">Jurnal Kepelatihan Diikuti</h2>
          </div>
          {programs.length === 0 ? (
            <p className="mt-4 text-xs text-slate-400">Pengguna ini belum terdaftar pada jurnal kepelatihan apa pun.</p>
          ) : (
            <ul className="mt-4 flex flex-col gap-2">
              {programs.map((p) => (
                <li key={p.id}>
                  <Link
                    to={`/detail-jurnal/${p.program_id}`}
                    className="flex items-center justify-between rounded-2xl border border-slate-200 px-4 py-2.5 text-xs transition hover:bg-slate-50"
                  >
                    <span className="font-medium text-slate-900">{p.program_name}</span>
                    <span className="text-slate-400">
                      {p.start_date ? formatShortDate(p.start_date) : ""} – {p.end_date ? formatShortDate(p.end_date) : ""}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {/* Grafik & Streak */}
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_20rem]">
        <TrainingChart stats={stats} fetching={isFetching} />
        <StreakCard stats={stats} />
      </div>

      <UserCompletedList
        key={`${userId}-${selectedProgramId}`}
        userId={userId}
        dateRange={dateFilter}
        programId={selectedProgramId || undefined}
      />
    </div>
  );
};

export default UserDetailOverview;
