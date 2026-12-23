import { Fragment } from "react";
import { Link } from "react-router-dom";
import { ChevronRight } from "lucide-react";
import { useTranslation } from "react-i18next";

export type Crumb = { label: string; to?: string };

export default function Breadcrumb({ items }: { items: Crumb[] }) {
  const { t } = useTranslation();

  return (
    <nav aria-label={t("ui.breadcrumb")} className="flex flex-wrap items-center gap-1 text-xs text-slate-400">
      {items.map((item, i) => (
        <Fragment key={i}>
          {i > 0 && <ChevronRight size={12} />}
          {item.to ? (
            <Link to={item.to} className="transition hover:text-slate-700">{item.label}</Link>
          ) : (
            <span aria-current="page" className="max-w-48 truncate font-medium text-slate-700">{item.label}</span>
          )}
        </Fragment>
      ))}
    </nav>
  );
}