const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export interface DateRangeValue {
  startDate: string;
  endDate: string;
}

export const parseYmd = (ymd: string) => {
  const [year, month, day] = ymd.split("-").map(Number);
  return { year, monthIndex: month - 1, day };
};

export const toYmd = (year: number, monthIndex: number, day: number) =>
  `${year}-${String(monthIndex + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;

export const isValidYmd = (str: string | null): str is string => {
  if (!str || !DATE_RE.test(str)) return false;
  const { year, monthIndex, day } = parseYmd(str);
  const dt = new Date(Date.UTC(year, monthIndex, day));
  return dt.getUTCFullYear() === year && dt.getUTCMonth() === monthIndex && dt.getUTCDate() === day;
};

export const diffDaysInclusive = (a: string, b: string) => {
  const pa = parseYmd(a);
  const pb = parseYmd(b);
  const utcA = Date.UTC(pa.year, pa.monthIndex, pa.day);
  const utcB = Date.UTC(pb.year, pb.monthIndex, pb.day);
  return Math.abs(Math.round((utcB - utcA) / 86_400_000)) + 1;
};

export const addDaysYmd = (ymd: string, delta: number) => {
  const p = parseYmd(ymd);
  const d = new Date(Date.UTC(p.year, p.monthIndex, p.day + delta));
  return toYmd(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
};
