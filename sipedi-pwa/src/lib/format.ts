import { t } from "@/lib/strings";

export const pad = (n: number) => String(n).padStart(2, "0");

export const toDateString = (d: Date) =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

export const convertToCountdown = (seconds: number) => {
  const safe = Math.max(0, Math.floor(seconds));
  return `${pad(Math.floor(safe / 60))}:${pad(safe % 60)}`;
};

export const formatTime = (iso: string) => {
  const d = new Date(iso);
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
const MONTHS_LONG = [
  "Januari", "Februari", "Maret", "April", "Mei", "Juni",
  "Juli", "Agustus", "September", "Oktober", "November", "Desember",
];
const DAYS = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];
const DAYS_SHORT = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];

export const formatDayLabel = (dateString: string) => {
  const [y, m, d] = dateString.split("-").map(Number);
  const date = new Date(y, m - 1, d);
  return `${DAYS[date.getDay()]}, ${d} ${MONTHS[m - 1]}`;
};

export const formatDateId = (isoDate: string) => {
  const date = new Date(`${isoDate}T12:00:00+07:00`);
  return date.toLocaleDateString("id-ID", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Asia/Jakarta",
  });
};

export const enumerateDates = (start: string, end: string) => {
  const result: string[] = [];
  const cur = new Date(`${start}T12:00:00Z`);
  const stop = new Date(`${end}T12:00:00Z`);
  let guard = 0;
  while (cur <= stop && guard < 366) {
    result.push(cur.toISOString().slice(0, 10));
    cur.setUTCDate(cur.getUTCDate() + 1);
    guard += 1;
  }
  return result;
};

export const minutesOf = (seconds?: number) =>
  seconds && seconds > 0 ? Math.max(1, Math.round(seconds / 60)) : 0;

export const formatRelativeTime = (iso: string, now = Date.now()) => {
  const seconds = Math.max(Math.floor((now - new Date(iso).getTime()) / 1000), 0);
  if (seconds < 60) return t("notif.just_now");
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return t("notif.minutes", { count: minutes });
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return t("notif.hours", { count: hours });
  const days = Math.floor(hours / 24);
  if (days < 7) return t("notif.days", { count: days });
  return new Date(iso).toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" });
};

export const monthTitle = (month: string) => {
  const [y, m] = month.split("-").map(Number);
  return `${MONTHS_LONG[m - 1]} ${y}`;
};

export const calendarCells = (month: string) => {
  const [y, m] = month.split("-").map(Number);
  const first = new Date(y, m - 1, 1);
  const startPad = first.getDay();
  const daysInMonth = new Date(y, m, 0).getDate();
  const prevDays = new Date(y, m - 1, 0).getDate();
  const cells: { date: string; day: number; outside: boolean }[] = [];
  for (let i = startPad - 1; i >= 0; i -= 1) {
    const day = prevDays - i;
    const date = new Date(y, m - 2, day);
    cells.push({ date: toDateString(date), day, outside: true });
  }
  for (let day = 1; day <= daysInMonth; day += 1) {
    cells.push({ date: toDateString(new Date(y, m - 1, day)), day, outside: false });
  }
  while (cells.length % 7 !== 0) {
    const last = cells[cells.length - 1];
    const next = new Date(`${last.date}T12:00:00`);
    next.setDate(next.getDate() + 1);
    cells.push({ date: toDateString(next), day: next.getDate(), outside: true });
  }
  return { cells, days: DAYS_SHORT };
};

export const shiftMonth = (month: string, delta: number) => {
  const [y, m] = month.split("-").map(Number);
  const date = new Date(y, m - 1 + delta, 1);
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}`;
};

export const exerciseAmount = (exercise: {
  repetition?: number | null;
  countdown_seconds?: number | null;
  distance?: number | null;
}) => {
  if (exercise.repetition != null) return `x${exercise.repetition}`;
  if (exercise.countdown_seconds != null) return convertToCountdown(exercise.countdown_seconds);
  if (exercise.distance != null) return `${exercise.distance} m`;
  return "";
};

export const sortByName = <T extends { exercise_name: string }>(list: T[]) =>
  [...list].sort((a, b) => a.exercise_name.localeCompare(b.exercise_name));

export const errorMessage = (error: unknown, fallback: string) => {
  if (typeof error === "string" && error.trim()) return error;
  if (error && typeof error === "object" && "message" in error) {
    const message = (error as { message?: unknown }).message;
    if (typeof message === "string" && message.trim()) return message;
  }
  return fallback;
};
