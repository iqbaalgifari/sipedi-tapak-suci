export const MAX_ESTIMATED_MINUTES = 600;

export const validateEstimatedMinutes = (value: string): true | string => {
  const v = value.trim();
  if (v === "") return "Perkiraan waktu wajib diisi.";
  const n = Number(v);
  if (!Number.isInteger(n) || n < 1) return "Masukkan bilangan bulat menit minimal 1.";
  if (n > MAX_ESTIMATED_MINUTES) return `Perkiraan waktu maksimal ${MAX_ESTIMATED_MINUTES} menit.`;
  return true;
};
