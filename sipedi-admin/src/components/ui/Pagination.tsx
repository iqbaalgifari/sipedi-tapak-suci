import ReactPaginateModule from "react-paginate";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useTranslation } from "react-i18next";

// Vite membungkus modul CommonJS ini sebagai objek { default }, jadi komponen aslinya diambil manual
const ReactPaginate =
  (ReactPaginateModule as unknown as { default?: typeof ReactPaginateModule }).default ?? ReactPaginateModule;

const pageBase =
  "flex h-9 min-w-9 items-center justify-center rounded-full px-3 text-xs font-medium transition cursor-pointer";

type PaginationProps = {
  page: number;
  limit: number;
  totalItems: number;
  totalPages: number;
  shown: number; // jumlah baris di halaman ini
  limitOptions?: number[];
  label: string;
  onPageChange: (page: number) => void;
  onLimitChange: (limit: number) => void;
};

export default function Pagination({
  page, limit, totalItems, totalPages, shown,
  limitOptions = [10, 25, 50], label, onPageChange, onLimitChange,
}: PaginationProps) {
  const { t } = useTranslation();
  const from = (page - 1) * limit + 1;
  const to = from + shown - 1;

  return (
    <nav
      aria-label={label}
      className="mt-2 flex flex-col items-center gap-3 border-t border-slate-100 pt-4 sm:flex-row sm:justify-between"
    >
      <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-xs text-slate-500">
        <span>{t("pagination.showing", { from, to, total: totalItems })}</span>
        <label className="flex items-center gap-2">
          {t("pagination.rowsPerPage")}
          <select
            value={limit}
            onChange={(e) => onLimitChange(Number(e.target.value))}
            className="h-8 rounded-lg border border-slate-200 bg-white px-2 text-xs outline-none focus:border-brand"
          >
            {limitOptions.map((n) => (
              <option key={n} value={n}>{n}</option>
            ))}
          </select>
        </label>
      </div>

      {totalPages > 1 && (
        <ReactPaginate
          pageCount={totalPages}
          forcePage={page - 1}
          onPageChange={({ selected }) => onPageChange(selected + 1)}
          pageRangeDisplayed={2}
          marginPagesDisplayed={1}
          previousLabel={<ChevronLeft size={16} />}
          nextLabel={<ChevronRight size={16} />}
          breakLabel="…"
          containerClassName="flex items-center gap-1.5"
          pageLinkClassName={`${pageBase} text-slate-600 hover:bg-slate-100`}
          activeLinkClassName="admin-pagination-active"
          previousLinkClassName={`${pageBase} text-slate-600 hover:bg-slate-100`}
          nextLinkClassName={`${pageBase} text-slate-600 hover:bg-slate-100`}
          breakLinkClassName={`${pageBase} text-slate-400 cursor-default`}
          disabledLinkClassName="opacity-40 pointer-events-none"
        />
      )}
    </nav>
  );
}