import type { Exercise } from "@/repository/CoachingRepository";
import { decimalRule, wholeNumberRule } from "@/utils/formRules";

export type Measure = "repetition" | "countdown" | "distance";

export const MEASURES: Record<
  Measure,
  { label: string; placeholder: string; inputMode: "numeric" | "decimal"; rule: (v: string) => true | string }
> = {
  repetition: { label: "Repetisi", placeholder: "mis. 12", inputMode: "numeric", rule: wholeNumberRule },
  countdown: { label: "Hitung mundur (detik)", placeholder: "mis. 30", inputMode: "numeric", rule: wholeNumberRule },
  distance: { label: "Jarak (meter)", placeholder: "mis. 100", inputMode: "decimal", rule: decimalRule },
};

export const validateMeasure = (value: string, measure: Measure): true | string =>
  value.trim() === "" ? `${MEASURES[measure].label} wajib diisi.` : MEASURES[measure].rule(value);

export const measureOf = (e: Exercise): { measure: Measure; value: string } => {
  if (e.repetition != null) return { measure: "repetition", value: String(e.repetition) };
  if (e.countdown_seconds != null) return { measure: "countdown", value: String(e.countdown_seconds) };
  if (e.distance != null) return { measure: "distance", value: String(Number(e.distance)) };
  return { measure: "repetition", value: "" };
};

export const hasMultipleMeasures = (e: Exercise) =>
  [e.repetition, e.countdown_seconds, e.distance].filter((v) => v != null).length > 1;
