import type { UseFormRegisterReturn } from "react-hook-form";
import { useTranslation } from "react-i18next";
import FormField from "@/components/ui/FormField";
import { inputClass } from "@/components/ui/FormStyles";
import { MEASURES, type Measure } from "@/utils/exerciseMeasure";

type Props = {
  measure: Measure;
  onMeasureChange: (m: Measure) => void;
  inputProps: UseFormRegisterReturn; // hasil register("...value")
  error?: string;
  compact?: boolean; // untuk kartu edit yang lebih sempit
  disabled?: boolean;
};

export default function MeasureField({ measure, onMeasureChange, inputProps, error, compact, disabled }: Props) {
  const { t } = useTranslation();
  const cfg = MEASURES[measure];

  return (
    <div className="flex flex-col gap-3">
      <p className={compact ? "text-xs font-medium text-slate-700" : "text-sm font-medium text-slate-700"}>
        {t("measureField.target")}
      </p>

      <div role="radiogroup" aria-label={t("measureField.group")} className="flex flex-wrap gap-2">
        {(Object.keys(MEASURES) as Measure[]).map((key) => {
          const active = measure === key;
          return (
            <button
              key={key}
              type="button"
              role="radio"
              aria-checked={active}
              disabled={disabled}
              onClick={() => !active && onMeasureChange(key)}
              className={`rounded-full border transition disabled:opacity-40 ${
                compact ? "px-3 py-1.5 text-xs" : "px-4 py-2 text-sm"
              } ${active ? "border-black bg-black text-white" : "border-slate-200 text-slate-600 hover:bg-slate-50"}`}
            >
              {t(`measureField.${key}.label`)}
            </button>
          );
        })}
      </div>

      <FormField label={t(`measureField.${measure}.label`)} error={error}>
        <input
          inputMode={cfg.inputMode}
          placeholder={t(`measureField.${measure}.placeholder`)}
          aria-invalid={!!error}
          className={inputClass(!!error)}
          {...inputProps}
        />
      </FormField>
    </div>
  );
}