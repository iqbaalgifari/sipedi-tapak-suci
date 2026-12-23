import { Pencil, Trash2 } from "lucide-react";
import { useTranslation } from "react-i18next";

const base =
  "admin-keep-light flex size-9 items-center justify-center rounded-full bg-white/90 text-neutral-800 shadow-sm backdrop-blur transition hover:bg-white";

export default function CardActions({ name, onEdit, onDelete }: { name: string; onEdit: () => void; onDelete: () => void }) {
  const { t } = useTranslation();

  return (
    <div className="absolute right-3 top-3 flex gap-2">
      <button type="button" onClick={onEdit} aria-label={t("ui.edit", { name })} className={`${base} hover:text-brand`}>
        <Pencil size={16} />
      </button>
      <button type="button" onClick={onDelete} aria-label={t("ui.deleteName", { name })} className={`${base} hover:text-red-500`}>
        <Trash2 size={16} />
      </button>
    </div>
  );
}