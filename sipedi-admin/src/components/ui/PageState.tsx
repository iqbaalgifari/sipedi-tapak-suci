import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import type { ApiError } from "@/repository/AuthRepository";

export function DetailSkeleton() {
  return (
    <div className="flex animate-pulse flex-col gap-6">
      <div className="h-4 w-48 rounded bg-slate-200" />
      <div className="h-52 rounded-3xl bg-slate-200" />
      <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <div key={i} className="h-72 rounded-3xl bg-slate-200" />
        ))}
      </div>
    </div>
  );
}

type DetailErrorProps = {
  error: ApiError | null;
  notFound: string;
  backTo: string;
  backLabel: string;
  onRetry: () => void;
};

export function DetailError({ error, notFound, backTo, backLabel, onRetry }: DetailErrorProps) {
  const { t } = useTranslation();
  const missing = error?.status === 404;

  return (
    <div className="rounded-3xl bg-white p-10 text-center shadow-sm">
      <p className="text-sm font-medium text-slate-900">{missing ? notFound : t("pageState.notLoaded")}</p>
      <p className="mt-1 text-xs text-slate-500">
        {missing ? t("pageState.mayBeDeleted") : t("common.checkConnection")}
      </p>
      {missing ? (
        <Link to={backTo} className="mt-4 inline-block rounded-full bg-black px-5 py-2 text-xs font-medium text-white hover:bg-neutral-800">
          {backLabel}
        </Link>
      ) : (
        <button type="button" onClick={onRetry} className="mt-4 rounded-full bg-black px-5 py-2 text-xs font-medium text-white hover:bg-neutral-800">
          {t("common.tryAgain")}
        </button>
      )}
    </div>
  );
}

export function GridSkeleton({ count = 3 }: { count?: number }) {
  return (
    <div className="grid animate-pulse gap-6 sm:grid-cols-2 xl:grid-cols-3">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="h-72 rounded-3xl bg-slate-200" />
      ))}
    </div>
  );
}

export function InlineError({ message, onRetry }: { message: string; onRetry: () => void }) {
  const { t } = useTranslation();

  return (
    <div className="rounded-3xl bg-white p-10 text-center shadow-sm">
      <p className="text-sm font-medium text-slate-900">{t("completedList.loadFailed")}</p>
      <p className="mt-1 text-xs text-slate-500">{message}</p>
      <button type="button" onClick={onRetry} className="mt-4 rounded-full bg-black px-5 py-2 text-xs font-medium text-white hover:bg-neutral-800">
        {t("common.tryAgain")}
      </button>
    </div>
  );
}