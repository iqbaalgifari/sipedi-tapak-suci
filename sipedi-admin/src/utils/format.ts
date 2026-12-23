const DATE_ONLY_RE = /^\d{4}-\d{2}-\d{2}$/;

const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();

export const formatDate = (iso: string) =>
  new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
    ...(DATE_ONLY_RE.test(iso) ? { timeZone: "UTC" } : {}),
  }).format(new Date(iso));

export const formatDateTime = (iso: string) =>
  new Intl.DateTimeFormat("id-ID", { dateStyle: "medium", timeStyle: "short" }).format(new Date(iso));

export const formatShortDate = (iso: string) =>
  new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(iso));

export const formatMinutes = (m: number) => {
  if (m < 60) return `${m} menit`;
  const hours = Math.floor(m / 60);
  const rem = m % 60;
  return rem ? `${hours} jam ${rem} menit` : `${hours} jam`;
};

export const compactMinutes = (m: number) => {
  if (m < 60) return `${m}mnt`;
  return `${Math.floor(m / 60)}j${String(m % 60).padStart(2, "0")}`;
};

export const timeAgo = (iso: string) => {
  const days = Math.round((startOfDay(new Date()) - startOfDay(new Date(iso))) / 86_400_000);
  if (days <= 0) return "hari ini";
  if (days === 1) return "kemarin";
  if (days < 30) return `${days} hari lalu`;
  return formatDate(iso);
};
