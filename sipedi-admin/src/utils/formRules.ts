export const wholeNumberRule = (v: string) =>
  v.trim() === "" || (/^\d+$/.test(v.trim()) && Number(v) > 0) || "Masukkan bilangan bulat lebih dari 0.";

export const decimalRule = (v: string) =>
  v.trim() === "" || (/^\d+(\.\d+)?$/.test(v.trim()) && Number(v) > 0) || "Masukkan angka lebih dari 0.";

export const toOptionalNumber = (v: string) => (v.trim() === "" ? undefined : Number(v.trim()));
