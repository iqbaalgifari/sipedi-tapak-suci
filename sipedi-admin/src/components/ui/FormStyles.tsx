const base = "w-full rounded-xl border bg-white px-4 text-sm outline-none focus:ring-2";

const state = (hasError: boolean) =>
  hasError
    ? "border-red-400 focus:border-red-400 focus:ring-red-100"
    : "border-slate-200 focus:border-brand focus:ring-brand/20";

export const inputClass = (hasError: boolean) => `h-11 ${base} ${state(hasError)}`;
export const textareaClass = (hasError: boolean) => `${base} resize-none py-3 ${state(hasError)}`;

export const primaryButton =
  "inline-flex h-11 items-center justify-center gap-2 rounded-full bg-black px-5 text-sm font-medium text-white transition hover:bg-neutral-800 disabled:cursor-not-allowed disabled:opacity-40";

export const secondaryButton =
  "inline-flex h-11 items-center justify-center gap-2 rounded-full border border-slate-200 px-5 text-sm font-medium text-slate-600 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40";