import { useCallback, useEffect, useState } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ChevronRight, Pencil, Plus, Power, Search, Trash2, UserMinus, Users } from "lucide-react";
import Avatar from "@/components/ui/Avatar";
import Pagination from "@/components/ui/Pagination";
import { useDebounce } from "@/hooks/useDebounce";
import { invalidateCoaching } from "@/hooks/useCoaching";
import { useUsers } from "@/hooks/useUserData";
import type { ApiError } from "@/repository/AuthRepository";
import { DashboardRepository, type UserListItem, type UserSort } from "@/repository/DashboardRepository";
import { formatDate } from "@/utils/format";

const LIMITS = [10, 25, 50];

const SORT_OPTIONS: { value: UserSort; label: string }[] = [
  { value: "newest", label: "Terbaru" },
  { value: "oldest", label: "Terlama" },
  { value: "name", label: "Nama A–Z" },
  { value: "active", label: "Paling aktif" },
];

const isSort = (v: string | null): v is UserSort => SORT_OPTIONS.some((o) => o.value === v);

const SkeletonRows = () => (
  <div className="animate-pulse divide-y divide-slate-100">
    {Array.from({ length: 6 }).map((_, i) => (
      <div key={i} className="flex items-center gap-3 py-3">
        <div className="size-10 rounded-full bg-slate-200" />
        <div className="h-3 w-40 rounded bg-slate-200" />
        <div className="ml-auto h-3 w-24 rounded bg-slate-100" />
      </div>
    ))}
  </div>
);

const UserOverview = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();

  const page = Math.max(Number(searchParams.get("page")) || 1, 1);
  const limitParam = Number(searchParams.get("limit"));
  const limit = LIMITS.includes(limitParam) ? limitParam : LIMITS[0];
  const sortParam = searchParams.get("sort");
  const sort: UserSort = isSort(sortParam) ? sortParam : "newest";
  const statusParam = searchParams.get("status");
  const statusFilter = statusParam === "Active" || statusParam === "Inactive" ? statusParam : undefined;
  const q = searchParams.get("q") ?? "";

  const [editing, setEditing] = useState<UserListItem | null>(null);
  const [editName, setEditName] = useState("");
  const [editEmail, setEditEmail] = useState("");
  const [editError, setEditError] = useState("");
  const [deleting, setDeleting] = useState<UserListItem | null>(null);
  const [actionError, setActionError] = useState("");

  const update = useCallback(
    (patch: Record<string, string | undefined>) => {
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          Object.entries(patch).forEach(([key, value]) => {
            if (value) next.set(key, value);
            else next.delete(key);
          });
          return next;
        },
        { replace: true }
      );
    },
    [setSearchParams]
  );

  const [searchInput, setSearchInput] = useState(q);
  const search = useDebounce(searchInput.trim());
  useEffect(() => {
    if (search !== q) update({ q: search || undefined, page: undefined });
  }, [search, q, update]);

  const { data, isPending, isError, isFetching, refetch } = useUsers({
    page,
    limit,
    search: q || undefined,
    sort,
    status: statusFilter,
  });

  const users = data?.data ?? [];
  const pagination = data?.pagination;

  const totalPages = pagination?.totalPages;
  useEffect(() => {
    if (totalPages !== undefined && totalPages > 0 && page > totalPages) {
      update({ page: totalPages > 1 ? String(totalPages) : undefined });
    }
  }, [totalPages, page, update]);

  const toggleStatus = useMutation<unknown, ApiError, { id: string; nextStatus: "Active" | "Inactive" }>({
    mutationFn: ({ id, nextStatus }) => DashboardRepository.updateStatus(id, nextStatus),
    onSuccess: () => {
      setActionError("");
      invalidateCoaching(queryClient);
    },
    onError: (err) => setActionError(err.message),
  });

  const saveEdit = useMutation<unknown, ApiError, { id: string; name: string; email: string }>({
    mutationFn: ({ id, name, email }) => DashboardRepository.updateUser(id, { name, email }),
    onSuccess: () => {
      setEditing(null);
      setEditError("");
      invalidateCoaching(queryClient);
    },
    onError: (err) => setEditError(err.message),
  });

  const removeUser = useMutation<unknown, ApiError, string>({
    mutationFn: (id) => DashboardRepository.removeUser(id),
    onSuccess: () => {
      setDeleting(null);
      setActionError("");
      invalidateCoaching(queryClient);
    },
    onError: (err) => setActionError(err.message),
  });

  const detachUser = useMutation<{ message: string }, ApiError, string>({
    mutationFn: (id) => DashboardRepository.detachFromCoach(id),
    onSuccess: () => {
      setDeleting(null);
      setActionError("");
      invalidateCoaching(queryClient);
    },
    onError: (err) => setActionError(err.message),
  });

  const from = `/daftar-pengguna${location.search}`;

  const openEdit = (u: UserListItem, e: React.MouseEvent) => {
    e.stopPropagation();
    setEditName(u.username);
    setEditEmail(u.email ?? "");
    setEditError("");
    setEditing(u);
  };

  const handleEditSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    if (!editName.trim() || !/^\S+@\S+\.\S+$/.test(editEmail.trim())) {
      setEditError("Nama dan alamat email yang valid wajib diisi.");
      return;
    }
    saveEdit.mutate({ id: editing.id, name: editName.trim(), email: editEmail.trim().toLowerCase() });
  };

  return (
    <div className="flex flex-col gap-6">
      <section className="flex flex-col gap-4 rounded-3xl bg-white p-6 shadow-sm sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-base font-semibold text-slate-900">Daftar Pengguna</h1>
              {pagination && (
                <span className="rounded-full bg-slate-100 px-3 py-1 text-xs text-slate-500">
                  {pagination.totalItems} pengguna
                </span>
              )}
            </div>
            <p className="text-xs text-slate-400">
              Daftarkan akun atlet agar dapat masuk via Google di aplikasi, kelola status aktif, dan pantau progres latihan.
            </p>
          </div>

          <Link
            to="/tambah-pengguna"
            className="inline-flex h-11 items-center gap-2 rounded-full bg-black px-5 text-sm font-medium text-white transition hover:bg-neutral-800"
          >
            <Plus size={16} />
            Tambah Pengguna
          </Link>
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap gap-2">
            {[
              { value: undefined, label: "Semua" },
              { value: "Active", label: "Aktif" },
              { value: "Inactive", label: "Nonaktif" },
            ].map((item) => {
              const active = statusFilter === item.value;
              return (
                <button
                  key={item.label}
                  type="button"
                  onClick={() => update({ status: item.value, page: undefined })}
                  className={`rounded-full px-4 py-2 text-xs font-medium transition ${
                    active ? "bg-black text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>

          <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row sm:items-center">
            <label className="relative w-full sm:w-64">
              <span className="sr-only">Cari pengguna</span>
              <input
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Cari nama atau email..."
                className="h-11 w-full rounded-xl border border-slate-200 bg-white pl-4 pr-10 text-sm outline-none transition focus:border-brand focus:ring-2 focus:ring-brand/20"
              />
              <Search size={16} className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-slate-400" />
            </label>

            <label className="flex items-center gap-2 text-xs text-slate-500">
              <span className="sr-only sm:not-sr-only">Urutkan</span>
              <select
                value={sort}
                onChange={(e) => update({ sort: e.target.value, page: undefined })}
                className="h-11 rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-700 outline-none focus:border-brand focus:ring-2 focus:ring-brand/20"
              >
                {SORT_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>{o.label}</option>
                ))}
              </select>
            </label>
          </div>
        </div>
      </section>

      {actionError && (
        <div role="alert" className="rounded-2xl bg-red-50 px-5 py-3 text-sm text-red-600">
          {actionError}
        </div>
      )}

      <section className="rounded-3xl bg-white p-6 shadow-sm">
        {isPending ? (
          <SkeletonRows />
        ) : isError ? (
          <div className="py-8 text-center">
            <p className="text-sm font-medium text-slate-900">Pengguna tidak dapat dimuat.</p>
            <p className="mt-1 text-xs text-slate-500">Periksa koneksi Anda lalu coba lagi.</p>
            <button
              type="button"
              onClick={() => refetch()}
              className="mt-4 rounded-full bg-black px-5 py-2 text-xs font-medium text-white hover:bg-neutral-800"
            >
              Coba lagi
            </button>
          </div>
        ) : users.length === 0 ? (
          <div className="flex flex-col items-center py-10 text-center">
            <Users size={32} className="text-slate-300" />
            <p className="mt-3 text-sm font-medium text-slate-900">
              {q ? `Tidak ada pengguna yang cocok dengan “${q}”.` : "Belum ada pengguna terdaftar."}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {q
                ? "Coba kata kunci nama atau email lain."
                : "Atlet yang mendaftar melalui aplikasi atau PWA dengan akun Google akan otomatis muncul di sini dan dapat langsung dipilih di kelas."}
            </p>
          </div>
        ) : (
          <>
            <div className={`overflow-x-auto transition-opacity ${isFetching ? "opacity-60" : "opacity-100"}`}>
              <table className="w-full min-w-180 text-left text-xs">
                <thead className="text-slate-400">
                  <tr>
                    <th className="py-2 font-normal">Pengguna</th>
                    <th className="py-2 font-normal">Email</th>
                    <th className="py-2 font-normal">Status</th>
                    <th className="py-2 font-normal">Kelas & Golongan Umur</th>
                    <th className="py-2 text-center font-normal">Selesai</th>
                    <th className="py-2 font-normal">Terdaftar</th>
                    <th className="py-2 text-right font-normal">Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {users.map((u) => {
                    const isActive = u.activation_status === "Active";
                    return (
                      <tr
                        key={u.id}
                        onClick={() => navigate(`/detail-pengguna/${u.id}`, { state: { from } })}
                        className="cursor-pointer border-t border-slate-100 transition hover:bg-slate-50"
                      >
                        <td className="py-3 pr-3">
                          <div className="flex items-center gap-3">
                            <Avatar image={u.image} name={u.username} className="size-10 rounded-full text-sm" />
                            <Link
                              to={`/detail-pengguna/${u.id}`}
                              state={{ from }}
                              onClick={(e) => e.stopPropagation()}
                              className="max-w-44 truncate text-sm font-medium text-slate-900 hover:underline"
                            >
                              {u.username}
                            </Link>
                          </div>
                        </td>
                        <td className="py-3 pr-3 text-slate-500">{u.email ?? "–"}</td>
                        <td className="py-3 pr-3">
                          <span
                            className={`inline-flex items-center rounded-full px-2.5 py-1 text-[11px] font-medium ${
                              isActive ? "bg-teal-50 text-teal-700" : "bg-rose-50 text-rose-600"
                            }`}
                          >
                            {isActive ? "Aktif" : "Nonaktif"}
                          </span>
                        </td>
                        <td className="py-3 pr-3">
                          {u.classes?.length ? (
                            <div className="flex flex-wrap gap-1">
                              {u.classes.slice(0, 2).map((c) => (
                                <span
                                  key={`${c.class_id}-${c.age_group_id}`}
                                  className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] text-slate-600"
                                >
                                  {c.class_name} · {c.age_group_name}
                                  {c.weight_class_name ? ` (${c.weight_class_name})` : ""}
                                  {c.seni_category_name ? ` (${c.seni_category_name})` : ""}
                                </span>
                              ))}
                              {u.classes.length > 2 && (
                                <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] text-slate-500">
                                  +{u.classes.length - 2}
                                </span>
                              )}
                            </div>
                          ) : (
                            <span className="text-slate-400">Belum masuk kelas</span>
                          )}
                        </td>
                        <td className="py-3 text-center">
                          <span
                            className={`rounded-full px-2.5 py-1 text-[11px] font-medium ${
                              u.completedCount > 0 ? "bg-teal-400 text-white" : "bg-slate-100 text-slate-400"
                            }`}
                          >
                            {u.completedCount}
                          </span>
                        </td>
                        <td className="py-3 pr-3 text-slate-500">{formatDate(u.createdAt)}</td>
                        <td className="py-3 text-right" onClick={(e) => e.stopPropagation()}>
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              title={isActive ? "Nonaktifkan akun" : "Aktifkan akun"}
                              disabled={toggleStatus.isPending}
                              onClick={() =>
                                toggleStatus.mutate({
                                  id: u.id,
                                  nextStatus: isActive ? "Inactive" : "Active",
                                })
                              }
                              className={`rounded-lg p-2 transition ${
                                isActive
                                  ? "text-teal-600 hover:bg-teal-50"
                                  : "text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                              }`}
                            >
                              <Power size={15} />
                            </button>
                            <button
                              type="button"
                              title="Ubah nama/email"
                              onClick={(e) => openEdit(u, e)}
                              className="rounded-lg p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-800"
                            >
                              <Pencil size={15} />
                            </button>
                            <button
                              type="button"
                              title={u.sharedWithOtherCoach ? "Keluarkan dari binaan Anda" : "Hapus pengguna"}
                              onClick={() => setDeleting(u)}
                              className="rounded-lg p-2 text-slate-400 transition hover:bg-red-50 hover:text-red-500"
                            >
                              {u.sharedWithOtherCoach ? <UserMinus size={15} /> : <Trash2 size={15} />}
                            </button>
                            <Link
                              to={`/detail-pengguna/${u.id}`}
                              state={{ from }}
                              className="rounded-lg p-2 text-slate-300 hover:text-slate-600"
                              aria-label="Lihat detail"
                            >
                              <ChevronRight size={16} />
                            </Link>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {pagination && (
              <Pagination
                page={pagination.page}
                limit={pagination.limit}
                totalItems={pagination.totalItems}
                totalPages={pagination.totalPages}
                shown={users.length}
                limitOptions={LIMITS}
                label="Halaman pengguna"
                onPageChange={(p) => update({ page: p > 1 ? String(p) : undefined })}
                onLimitChange={(n) => update({ limit: String(n), page: undefined })}
              />
            )}
          </>
        )}
      </section>

      {/* Modal Ubah Pengguna */}
      {editing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <form onSubmit={handleEditSubmit} className="w-full max-w-md rounded-3xl bg-white p-6 shadow-xl">
            <h2 className="text-base font-semibold text-slate-900">Ubah Data Pengguna</h2>
            <p className="mt-1 text-xs text-slate-400">Pastikan alamat email sesuai akun Google atlet.</p>

            <div className="mt-4 flex flex-col gap-3">
              <label className="flex flex-col gap-1">
                <span className="text-xs font-medium text-slate-600">Nama Lengkap</span>
                <input
                  type="text"
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="h-11 rounded-xl border border-slate-200 px-3 text-sm outline-none focus:border-black"
                />
              </label>

              <label className="flex flex-col gap-1">
                <span className="text-xs font-medium text-slate-600">Email Google</span>
                <input
                  type="email"
                  value={editEmail}
                  onChange={(e) => setEditEmail(e.target.value)}
                  disabled={Boolean(editing.sharedWithOtherCoach)}
                  className="h-11 rounded-xl border border-slate-200 px-3 text-sm outline-none focus:border-black disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-400"
                />
                {editing.sharedWithOtherCoach && (
                  <span className="text-[11px] text-amber-600">
                    Email login terkunci karena atlet juga terhubung dengan pelatih lain / mendaftar mandiri.
                  </span>
                )}
              </label>
            </div>

            {editError && <p className="mt-3 text-xs text-red-500">{editError}</p>}

            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="rounded-full px-4 py-2 text-xs font-medium text-slate-500 hover:bg-slate-100"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={saveEdit.isPending}
                className="rounded-full bg-black px-5 py-2 text-xs font-medium text-white hover:bg-neutral-800 disabled:opacity-50"
              >
                {saveEdit.isPending ? "Menyimpan..." : "Simpan"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal Hapus / Keluarkan Pengguna */}
      {deleting && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-md rounded-3xl bg-white p-6 shadow-xl">
            <h2 className="text-base font-semibold text-slate-900">
              {deleting.sharedWithOtherCoach
                ? `Keluarkan “${deleting.username}” dari Binaan Anda?`
                : `Hapus “${deleting.username}”?`}
            </h2>
            <p className="mt-2 text-xs leading-relaxed text-slate-500">
              {deleting.sharedWithOtherCoach
                ? "Akun atlet ini juga terdaftar atau memiliki riwayat dengan pelatih lain, sehingga tidak dapat dihapus permanen. Anda dapat mengeluarkannya dari seluruh kelas & jurnal binaan Anda tanpa menghapus akun globalnya."
                : "Seluruh keanggotaan kelas, program, riwayat latihan, dan sesi login pengguna ini akan ikut dihapus permanen."}
            </p>
            {actionError && <p className="mt-3 text-xs text-red-500">{actionError}</p>}
            <div className="mt-6 flex flex-wrap justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setDeleting(null);
                  setActionError("");
                }}
                className="rounded-full px-4 py-2 text-xs font-medium text-slate-500 hover:bg-slate-100"
              >
                Batal
              </button>
              {deleting.classes.length > 0 && !deleting.sharedWithOtherCoach && (
                <button
                  type="button"
                  disabled={detachUser.isPending || removeUser.isPending}
                  onClick={() => detachUser.mutate(deleting.id)}
                  className="rounded-full border border-slate-200 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                >
                  {detachUser.isPending ? "Memproses..." : "Keluarkan dari Kelas Saya Saja"}
                </button>
              )}
              {deleting.sharedWithOtherCoach ? (
                <button
                  type="button"
                  disabled={detachUser.isPending}
                  onClick={() => detachUser.mutate(deleting.id)}
                  className="rounded-full bg-amber-600 px-5 py-2 text-xs font-medium text-white hover:bg-amber-700 disabled:opacity-50"
                >
                  {detachUser.isPending ? "Mengeluarkan..." : "Keluarkan dari Binaan Saya"}
                </button>
              ) : (
                <button
                  type="button"
                  disabled={removeUser.isPending || detachUser.isPending}
                  onClick={() => removeUser.mutate(deleting.id)}
                  className="rounded-full bg-red-500 px-5 py-2 text-xs font-medium text-white hover:bg-red-600 disabled:opacity-50"
                >
                  {removeUser.isPending ? "Menghapus..." : "Ya, Hapus Permanen"}
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default UserOverview;
