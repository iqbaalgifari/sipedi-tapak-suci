import { useEffect, useMemo, useRef, useState } from "react";
import { Calendar, ChevronLeft, ChevronRight, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import { addDaysYmd, diffDaysInclusive, parseYmd, toYmd, type DateRangeValue } from "@/utils/dateRange";
import { formatDate, formatShortDate } from "@/utils/format";

interface DateRangePickerProps {
  value: DateRangeValue | null;
  onChange: (next: DateRangeValue | null) => void;
  maxDays?: number;
  trainedDates?: string[];
}

const DAY_KEYS = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"] as const;

const todayYmd = () => {
  const now = new Date();
  return toYmd(now.getFullYear(), now.getMonth(), now.getDate());
};

interface CalendarCell {
  ymd: string;
  day: number;
  inMonth: boolean;
}

const buildMonthGrid = (year: number, monthIndex: number): CalendarCell[] => {
  const firstDay = new Date(Date.UTC(year, monthIndex, 1));
  // Senin = 0 .. Minggu = 6
  const startOffset = (firstDay.getUTCDay() + 6) % 7;
  const gridStart = new Date(Date.UTC(year, monthIndex, 1 - startOffset));

  return Array.from({ length: 42 }, (_, i) => {
    const d = new Date(Date.UTC(gridStart.getUTCFullYear(), gridStart.getUTCMonth(), gridStart.getUTCDate() + i));
    const y = d.getUTCFullYear();
    const m = d.getUTCMonth();
    const day = d.getUTCDate();
    return {
      ymd: toYmd(y, m, day),
      day,
      inMonth: y === year && m === monthIndex,
    };
  });
};

export default function DateRangePicker({
  value,
  onChange,
  maxDays = 31,
  trainedDates,
}: DateRangePickerProps) {
  const { t, i18n } = useTranslation();
  const locale = i18n.resolvedLanguage === "id" ? "id-ID" : "en-GB";
  const today = todayYmd();
  const trainedSet = useMemo(() => new Set(trainedDates ?? []), [trainedDates]);

  const [open, setOpen] = useState(false);
  const [draftStart, setDraftStart] = useState<string | null>(value?.startDate ?? null);
  const [draftEnd, setDraftEnd] = useState<string | null>(value?.endDate ?? null);
  const [hovered, setHovered] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const initialAnchor = parseYmd(value?.endDate ?? today);
  const [viewYear, setViewYear] = useState(initialAnchor.year);
  const [viewMonth, setViewMonth] = useState(initialAnchor.monthIndex);

  const containerRef = useRef<HTMLDivElement>(null);

  const openPopover = () => {
    const start = value?.startDate ?? null;
    const end = value?.endDate ?? null;
    const anchor = parseYmd(end ?? start ?? today);
    setDraftStart(start);
    setDraftEnd(end);
    setHovered(null);
    setErrorMsg(null);
    setViewYear(anchor.year);
    setViewMonth(anchor.monthIndex);
    setOpen(true);
  };

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent) => {
      if (!containerRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  const cells = useMemo(() => buildMonthGrid(viewYear, viewMonth), [viewYear, viewMonth]);

  const monthTitle = useMemo(
    () =>
      new Intl.DateTimeFormat(locale, { month: "long", year: "numeric", timeZone: "UTC" }).format(
        new Date(Date.UTC(viewYear, viewMonth, 1))
      ),
    [locale, viewYear, viewMonth]
  );

  const shiftMonth = (delta: number) => {
    const d = new Date(Date.UTC(viewYear, viewMonth + delta, 1));
    setViewYear(d.getUTCFullYear());
    setViewMonth(d.getUTCMonth());
  };

  const handleDayClick = (ymd: string) => {
    if (!draftStart || (draftStart && draftEnd)) {
      setDraftStart(ymd);
      setDraftEnd(null);
      setErrorMsg(null);
      return;
    }

    if (ymd === draftStart) {
      setDraftEnd(ymd);
      setErrorMsg(null);
      return;
    }

    const span = diffDaysInclusive(draftStart, ymd);
    if (span > maxDays) {
      setErrorMsg(t("dateFilter.maxRangeError", { max: maxDays }));
      return;
    }

    const [start, end] = ymd < draftStart ? [ymd, draftStart] : [draftStart, ymd];
    setDraftStart(start);
    setDraftEnd(end);
    setErrorMsg(null);
  };

  const applyPreset = (start: string, end: string) => {
    const anchor = parseYmd(end);
    setDraftStart(start);
    setDraftEnd(end);
    setErrorMsg(null);
    setViewYear(anchor.year);
    setViewMonth(anchor.monthIndex);
  };

  const handleApply = () => {
    if (!draftStart) {
      onChange(null);
    } else {
      onChange({ startDate: draftStart, endDate: draftEnd ?? draftStart });
    }
    setOpen(false);
  };

  const handleReset = () => {
    setDraftStart(null);
    setDraftEnd(null);
    setHovered(null);
    setErrorMsg(null);
    onChange(null);
    setOpen(false);
  };

  // Hitung rentang preview (saat hover tanggal kedua)
  let previewStart = draftStart;
  let previewEnd = draftEnd;
  if (draftStart && !draftEnd && hovered && diffDaysInclusive(draftStart, hovered) <= maxDays) {
    previewStart = hovered < draftStart ? hovered : draftStart;
    previewEnd = hovered < draftStart ? draftStart : hovered;
  }

  const draftSpan = draftStart && draftEnd ? diffDaysInclusive(draftStart, draftEnd) : draftStart ? 1 : 0;

  const buttonLabel = (() => {
    if (!value) return t("dateFilter.defaultLabel");
    if (value.startDate === value.endDate) return formatDate(value.startDate);
    const span = diffDaysInclusive(value.startDate, value.endDate);
    return `${formatShortDate(value.startDate)} – ${formatDate(value.endDate)} (${t("plural.day", { count: span })})`;
  })();

  const statusText = (() => {
    if (errorMsg) return errorMsg;
    if (!draftStart) return t("dateFilter.pickHint", { max: maxDays });
    if (!draftEnd) return t("dateFilter.pickEndHint", { max: maxDays });
    if (draftSpan === 1) return formatDate(draftStart);
    return `${formatShortDate(draftStart)} – ${formatDate(draftEnd)} · ${t("dateFilter.rangeSelectedHint", {
      count: draftSpan,
      max: maxDays,
    })}`;
  })();

  return (
    <div ref={containerRef} className="relative inline-flex items-center gap-1.5">
      <button
        type="button"
        onClick={() => (open ? setOpen(false) : openPopover())}
        aria-expanded={open}
        aria-label={t("dateFilter.label")}
        className={`inline-flex h-10 items-center gap-2 rounded-xl px-3.5 text-xs font-medium shadow-sm transition cursor-pointer ${
          value
            ? "bg-black text-white hover:bg-neutral-800"
            : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
        }`}
      >
        <Calendar size={15} className={value ? "text-white/80" : "text-slate-400"} />
        <span>{buttonLabel}</span>
      </button>

      {value && (
        <button
          type="button"
          onClick={() => onChange(null)}
          aria-label={t("dateFilter.clearFilter")}
          title={t("dateFilter.clearFilter")}
          className="inline-flex size-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-500 shadow-sm transition hover:bg-slate-50 hover:text-slate-900 cursor-pointer"
        >
          <X size={15} />
        </button>
      )}

      {open && (
        <div
          role="dialog"
          aria-label={t("dateFilter.label")}
          className="absolute left-0 top-12 z-50 w-80 max-w-[calc(100vw-2rem)] rounded-2xl border border-slate-200 bg-white p-4 shadow-xl sm:left-auto sm:right-0"
        >
          {/* Quick presets */}
          <div className="mb-3 flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => applyPreset(today, today)}
              className="rounded-lg bg-slate-100 px-2.5 py-1 text-[11px] font-medium text-slate-700 transition hover:bg-slate-200 cursor-pointer"
            >
              {t("dateFilter.today")}
            </button>
            <button
              type="button"
              onClick={() => applyPreset(addDaysYmd(today, -6), today)}
              className="rounded-lg bg-slate-100 px-2.5 py-1 text-[11px] font-medium text-slate-700 transition hover:bg-slate-200 cursor-pointer"
            >
              {t("dateFilter.last7Days")}
            </button>
            <button
              type="button"
              onClick={() => applyPreset(addDaysYmd(today, -29), today)}
              className="rounded-lg bg-slate-100 px-2.5 py-1 text-[11px] font-medium text-slate-700 transition hover:bg-slate-200 cursor-pointer"
            >
              {t("dateFilter.last30Days")}
            </button>
          </div>

          {/* Month navigation */}
          <div className="mb-3 flex items-center justify-between">
            <button
              type="button"
              onClick={() => shiftMonth(-1)}
              aria-label={t("dateFilter.prevMonth")}
              className="flex size-8 items-center justify-center rounded-lg text-slate-600 transition hover:bg-slate-100 cursor-pointer"
            >
              <ChevronLeft size={16} />
            </button>
            <span className="text-sm font-semibold capitalize text-slate-900">{monthTitle}</span>
            <button
              type="button"
              onClick={() => shiftMonth(1)}
              aria-label={t("dateFilter.nextMonth")}
              className="flex size-8 items-center justify-center rounded-lg text-slate-600 transition hover:bg-slate-100 cursor-pointer"
            >
              <ChevronRight size={16} />
            </button>
          </div>

          {/* Weekday headers */}
          <div className="mb-1 grid grid-cols-7 text-center text-[11px] font-medium text-slate-400">
            {DAY_KEYS.map((key) => (
              <span key={key} className="py-1">
                {t(`days.${key}`)}
              </span>
            ))}
          </div>

          {/* Days grid */}
          <div className="grid grid-cols-7 gap-y-1">
            {cells.map((cell) => {
              const isStart = previewStart === cell.ymd;
              const isEnd = previewEnd === cell.ymd;
              const isEndpoint = isStart || isEnd;
              const inRange = Boolean(
                previewStart && previewEnd && cell.ymd > previewStart && cell.ymd < previewEnd
              );
              const isSelectingEnd = Boolean(draftStart && !draftEnd);
              const exceedsMax =
                isSelectingEnd && draftStart !== null && diffDaysInclusive(draftStart, cell.ymd) > maxDays;
              const isToday = cell.ymd === today;
              const hasTrained = trainedSet.has(cell.ymd);

              return (
                <button
                  key={cell.ymd}
                  type="button"
                  disabled={exceedsMax}
                  onClick={() => handleDayClick(cell.ymd)}
                  onMouseEnter={() => isSelectingEnd && setHovered(cell.ymd)}
                  onMouseLeave={() => isSelectingEnd && setHovered(null)}
                  title={
                    exceedsMax
                      ? t("dateFilter.maxRangeError", { max: maxDays })
                      : hasTrained
                        ? `${cell.ymd} · ${t("dateFilter.trainedDay")}`
                        : cell.ymd
                  }
                  className={`relative flex h-10 w-full items-center justify-center text-xs transition ${
                    isEndpoint
                      ? "rounded-lg bg-black font-semibold text-white"
                      : inRange
                        ? "bg-slate-100 font-medium text-slate-900"
                        : exceedsMax
                          ? "cursor-not-allowed text-slate-300"
                          : cell.inMonth
                            ? "rounded-lg text-slate-800 hover:bg-slate-100 cursor-pointer"
                            : "rounded-lg text-slate-400 hover:bg-slate-50 cursor-pointer"
                  } ${isToday && !isEndpoint ? "ring-1 ring-inset ring-slate-300" : ""}`}
                >
                  <span>{cell.day}</span>
                  {hasTrained && (
                    <span
                      aria-hidden="true"
                      className={`absolute bottom-1 size-1.5 rounded-full ${
                        isEndpoint ? "bg-blue-400" : exceedsMax ? "bg-blue-300" : "bg-blue-500"
                      }`}
                    />
                  )}
                </button>
              );
            })}
          </div>

          {/* Legend & validation message */}
          <div className="mt-3 flex items-center gap-1.5 text-[11px] text-slate-500">
            <span aria-hidden="true" className="size-1.5 shrink-0 rounded-full bg-blue-500" />
            <span>{t("dateFilter.trainedDay")}</span>
          </div>
          <p className={`mt-1.5 text-[11px] leading-relaxed ${errorMsg ? "font-medium text-rose-600" : "text-slate-500"}`}>
            {statusText}
          </p>

          {/* Footer actions */}
          <div className="mt-3 flex items-center justify-between gap-2 border-t border-slate-100 pt-3">
            <button
              type="button"
              onClick={handleReset}
              className="rounded-xl px-3 py-1.5 text-xs font-medium text-slate-600 transition hover:bg-slate-100 cursor-pointer"
            >
              {t("dateFilter.reset")}
            </button>
            <button
              type="button"
              onClick={handleApply}
              className="rounded-xl bg-black px-4 py-1.5 text-xs font-medium text-white transition hover:bg-neutral-800 cursor-pointer"
            >
              {t("dateFilter.apply")}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
