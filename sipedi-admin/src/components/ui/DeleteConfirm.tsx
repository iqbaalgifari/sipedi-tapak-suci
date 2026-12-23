import { useTranslation } from "react-i18next";

type DeleteConfirmProps = {
  title: string;
  hint: string;
  pending: boolean;
  error?: string;
  onConfirm: () => void;
  onCancel: () => void;
};

export default function DeleteConfirm({ title, hint, pending, error, onConfirm, onCancel }: DeleteConfirmProps) {
  const { t } = useTranslation();

  return (
    <div className="px-2 pt-4">
      <p className="text-sm font-medium text-slate-900">{title}</p>
      <p className="mt-1 text-xs text-slate-400">{hint}</p>
      {error && <p role="alert" className="mt-2 text-xs text-red-500">{error}</p>}

      <div className="mt-4 flex items-center gap-3">
        <button
          type="button"
          onClick={onConfirm}
          disabled={pending}
          className="h-10 rounded-full bg-red-500 px-5 text-xs font-medium text-white transition hover:bg-red-600 disabled:opacity-40"
        >
          {pending ? t("ui.deleting") : t("ui.delete")}
        </button>
        <button type="button" onClick={onCancel} disabled={pending} className="text-xs text-slate-500 hover:text-slate-800">
          {t("common.cancel")}
        </button>
      </div>
    </div>
  );
}