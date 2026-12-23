import { useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Check, Pencil, Plus, Scale, Search, Tag, Trash2, UserMinus, Users } from "lucide-react";
import Avatar from "@/components/ui/Avatar";
import Breadcrumb from "@/components/ui/Breadcrumb";
import DetailHero from "@/components/ui/DetailHero";
import { DetailError, DetailSkeleton } from "@/components/ui/PageState";
import { primaryButton } from "@/components/ui/FormStyles";
import { invalidateCoaching, useAgeGroupDetail } from "@/hooks/useCoaching";
import { useUsers } from "@/hooks/useUserData";
import type { ApiError } from "@/repository/AuthRepository";
import {
  AGE_GROUPS,
  AgeGroupRepository,
  ClassRepository,
  SENI_CATEGORIES,
  SeniCategoryRepository,
  WeightClassRepository,
  type SeniCategoryName,
  type WeightClass,
} from "@/repository/CoachingRepository";

export default function CategoryDetailOverview() {
  const { ageGroupId = "" } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const { data: ageGroup, isPending, isError, error, refetch } = useAgeGroupDetail(ageGroupId);
  const { data: activeUsersRes } = useUsers({ page: 1, limit: 200, status: "Active", sort: "name" });

  // Edit Golongan Umur
  const [editing, setEditing] = useState(false);
  const [editName, setEditName] = useState("");
  const [editImage, setEditImage] = useState<File | null>(null);

  // Kelas Berat Badan (create & inline edit)
  const [showAddWeight, setShowAddWeight] = useState(false);
  const [wcName, setWcName] = useState("");
  const [wcMin, setWcMin] = useState("");
  const [wcMax, setWcMax] = useState("");
  const [editingWeight, setEditingWeight] = useState<WeightClass | null>(null);

  // Kategori TGR Seni
  const [selectedSeniCat, setSelectedSeniCat] = useState<SeniCategoryName | "">("");

  // Daftarkan Anggota
  const [showAssign, setShowAssign] = useState(false);
  const [userSearch, setUserSearch] = useState("");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [assignWeightId, setAssignWeightId] = useState<string>("");
  const [assignSeniCatId, setAssignSeniCatId] = useState<string>("");

  const assignMembers = useMutation<
    unknown,
    ApiError,
    { ids: string[]; weightClassId: string | null; seniCategoryId: string | null }
  >({
    mutationFn: ({ ids, weightClassId, seniCategoryId }) =>
      AgeGroupRepository.assignMembers(ageGroup?.class_id ?? "", ageGroupId, ids, {
        weightClassId,
        seniCategoryId,
      }),
    onSuccess: async () => {
      await invalidateCoaching(queryClient);
      setSelectedIds([]);
      setAssignWeightId("");
      setAssignSeniCatId("");
      setShowAssign(false);
    },
  });

  const removeMember = useMutation<unknown, ApiError, string>({
    mutationFn: (userId) => ClassRepository.removeMember(ageGroup?.class_id ?? "", userId),
    onSuccess: () => invalidateCoaching(queryClient),
  });

  const updateAgeGroup = useMutation<unknown, ApiError, { age_group_name: string; image?: File | null }>({
    mutationFn: (payload) => AgeGroupRepository.update(ageGroupId, payload),
    onSuccess: async () => {
      await invalidateCoaching(queryClient);
      setEditing(false);
      setEditImage(null);
    },
  });

  const deleteAgeGroup = useMutation<unknown, ApiError, void>({
    mutationFn: () => AgeGroupRepository.remove(ageGroupId),
    onSuccess: async () => {
      await invalidateCoaching(queryClient);
      navigate(ageGroup?.class_id ? `/detail-kelas/${ageGroup.class_id}` : "/golongan-umur");
    },
  });

  const createWeightClass = useMutation<
    unknown,
    ApiError,
    { weight_class_name: string; min_weight_kg: number; max_weight_kg: number }
  >({
    mutationFn: (payload) => WeightClassRepository.create(ageGroupId, payload),
    onSuccess: async () => {
      await invalidateCoaching(queryClient);
      setWcName("");
      setWcMin("");
      setWcMax("");
      setShowAddWeight(false);
    },
  });

  const updateWeightClass = useMutation<
    unknown,
    ApiError,
    { id: string; weight_class_name: string; min_weight_kg: number; max_weight_kg: number }
  >({
    mutationFn: ({ id, ...payload }) => WeightClassRepository.update(id, payload),
    onSuccess: async () => {
      await invalidateCoaching(queryClient);
      setEditingWeight(null);
    },
  });

  const deleteWeightClass = useMutation<unknown, ApiError, string>({
    mutationFn: (weightClassId) => WeightClassRepository.remove(weightClassId),
    onSuccess: () => invalidateCoaching(queryClient),
  });

  const createSeniCategory = useMutation<unknown, ApiError, SeniCategoryName>({
    mutationFn: (name) => SeniCategoryRepository.create(ageGroupId, name),
    onSuccess: async () => {
      await invalidateCoaching(queryClient);
      setSelectedSeniCat("");
    },
  });

  const deleteSeniCategory = useMutation<unknown, ApiError, string>({
    mutationFn: (seniCategoryId) => SeniCategoryRepository.remove(seniCategoryId),
    onSuccess: () => invalidateCoaching(queryClient),
  });

  const existingMemberIds = useMemo(
    () => new Set((ageGroup?.members ?? []).map((m) => m.user_id)),
    [ageGroup?.members]
  );

  const candidateUsers = useMemo(() => {
    const all = activeUsersRes?.data ?? [];
    const q = userSearch.trim().toLowerCase();
    return all.filter((u) => {
      if (existingMemberIds.has(u.id)) return false;
      if (!q) return true;
      return u.username.toLowerCase().includes(q) || (u.email ?? "").toLowerCase().includes(q);
    });
  }, [activeUsersRes?.data, existingMemberIds, userSearch]);

  if (isPending) return <DetailSkeleton />;
  if (isError || !ageGroup) {
    return (
      <DetailError
        error={error}
        notFound="Golongan umur tidak ditemukan."
        backTo="/golongan-umur"
        backLabel="Kembali ke daftar golongan umur"
        onRetry={refetch}
      />
    );
  }

  const members = ageGroup.members ?? [];
  const weightClasses = ageGroup.weight_classes ?? [];
  const seniCategories = ageGroup.seni_categories ?? [];
  const classType = ageGroup.class?.class_type ?? "Tanding";
  const isTanding = classType === "Tanding";
  const existingSeniNames = new Set(seniCategories.map((sc) => sc.category_name));
  const availableSeniOptions = SENI_CATEGORIES.filter((name) => !existingSeniNames.has(name));

  const toggleUser = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleSaveNewWeight = (e: React.FormEvent) => {
    e.preventDefault();
    createWeightClass.mutate({
      weight_class_name: wcName.trim(),
      min_weight_kg: Number(wcMin),
      max_weight_kg: Number(wcMax),
    });
  };

  const handleSaveEditWeight = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingWeight) return;
    updateWeightClass.mutate({
      id: editingWeight.id,
      weight_class_name: editingWeight.weight_class_name.trim(),
      min_weight_kg: Number(editingWeight.min_weight_kg),
      max_weight_kg: Number(editingWeight.max_weight_kg),
    });
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Breadcrumb
          items={[
            { label: "Kelas", to: "/daftar-kelas" },
            ...(ageGroup.class
              ? [{ label: ageGroup.class.class_name, to: `/detail-kelas/${ageGroup.class.id}` }]
              : []),
            { label: ageGroup.age_group_name },
          ]}
        />

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setEditName(ageGroup.age_group_name);
              setEditImage(null);
              updateAgeGroup.reset();
              setEditing((v) => !v);
            }}
            className="inline-flex h-10 items-center gap-1.5 rounded-full border border-slate-200 bg-white px-4 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <Pencil size={14} />
            Ubah Golongan Umur
          </button>
          <button
            type="button"
            disabled={deleteAgeGroup.isPending}
            onClick={() => {
              if (window.confirm(`Hapus golongan umur "${ageGroup.age_group_name}"?`)) {
                deleteAgeGroup.mutate();
              }
            }}
            className="inline-flex h-10 items-center gap-1.5 rounded-full border border-rose-200 bg-white px-4 text-xs font-medium text-rose-600 hover:bg-rose-50"
          >
            <Trash2 size={14} />
            Hapus
          </button>
        </div>
      </div>

      <DetailHero
        image={ageGroup.age_group_image}
        eyebrow={`${ageGroup.class?.class_name ?? "Kelas"} · ${classType}`}
        title={ageGroup.age_group_name}
        stats={[
          isTanding
            ? `${weightClasses.length} kelas berat badan`
            : `${seniCategories.length} kategori TGR`,
          `${members.length} anggota terdaftar`,
        ]}
      />

      {editing && (
        <section className="rounded-3xl bg-white p-6 shadow-sm">
          <h2 className="text-sm font-semibold text-slate-900">Ubah Golongan Umur</h2>
          <div className="mt-4 grid max-w-xl gap-4 sm:grid-cols-2">
            <label className="flex flex-col gap-1">
              <span className="text-xs font-medium text-slate-600">Golongan Umur</span>
              <select
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                className="h-11 rounded-xl border border-slate-200 px-3 text-sm outline-none focus:border-black"
              >
                {AGE_GROUPS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </label>

            <label className="flex flex-col gap-1">
              <span className="text-xs font-medium text-slate-600">Ganti Gambar (Opsional)</span>
              <input
                type="file"
                accept="image/jpeg,image/png"
                onChange={(e) => setEditImage(e.target.files?.[0] ?? null)}
                className="h-11 rounded-xl border border-slate-200 px-3 py-2 text-xs text-slate-600"
              />
            </label>
          </div>
          {updateAgeGroup.error && <p className="mt-3 text-xs text-red-500">{updateAgeGroup.error.message}</p>}
          <div className="mt-4 flex gap-3">
            <button
              type="button"
              disabled={updateAgeGroup.isPending}
              onClick={() => updateAgeGroup.mutate({ age_group_name: editName, image: editImage })}
              className={primaryButton}
            >
              {updateAgeGroup.isPending ? "Menyimpan..." : "Simpan Perubahan"}
            </button>
            <button
              type="button"
              onClick={() => setEditing(false)}
              className="text-xs text-slate-500 hover:text-slate-800"
            >
              Batal
            </button>
          </div>
        </section>
      )}

      {/* Kelas Berat Badan (Tanding) atau Kategori TGR (Seni) */}
      {isTanding ? (
        <section className="rounded-3xl bg-white p-6 shadow-sm sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Kelas Berat Badan</h2>
              <p className="text-xs text-slate-400">
                Tambahkan kelas berat badan beserta rentang berat awal dan akhir (kg) untuk golongan umur ini.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                createWeightClass.reset();
                setShowAddWeight((v) => !v);
              }}
              className={primaryButton}
            >
              <Plus size={16} />
              {showAddWeight ? "Tutup Form" : "Tambah Kelas Berat"}
            </button>
          </div>

          {showAddWeight && (
            <form
              onSubmit={handleSaveNewWeight}
              className="mt-5 grid gap-4 rounded-2xl border border-slate-200 bg-slate-50 p-5 sm:grid-cols-4"
            >
              <label className="flex flex-col gap-1 sm:col-span-2">
                <span className="text-xs font-medium text-slate-600">Kelas</span>
                <input
                  type="text"
                  required
                  value={wcName}
                  onChange={(e) => setWcName(e.target.value)}
                  placeholder="mis. Kelas A"
                  className="h-11 rounded-xl border border-slate-200 bg-white px-3 text-sm outline-none focus:border-black"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-xs font-medium text-slate-600">Berat Badan Awal (kg)</span>
                <input
                  type="number"
                  step="0.1"
                  min="1"
                  required
                  value={wcMin}
                  onChange={(e) => setWcMin(e.target.value)}
                  placeholder="mis. 45"
                  className="h-11 rounded-xl border border-slate-200 bg-white px-3 text-sm outline-none focus:border-black"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-xs font-medium text-slate-600">Berat Badan Akhir (kg)</span>
                <input
                  type="number"
                  step="0.1"
                  min="1"
                  required
                  value={wcMax}
                  onChange={(e) => setWcMax(e.target.value)}
                  placeholder="mis. 50"
                  className="h-11 rounded-xl border border-slate-200 bg-white px-3 text-sm outline-none focus:border-black"
                />
              </label>

              {createWeightClass.error && (
                <p className="text-xs text-red-500 sm:col-span-4">{createWeightClass.error.message}</p>
              )}

              <div className="flex items-center gap-3 sm:col-span-4">
                <button
                  type="submit"
                  disabled={createWeightClass.isPending}
                  className="h-10 rounded-full bg-black px-5 text-xs font-medium text-white hover:bg-neutral-800 disabled:opacity-40"
                >
                  {createWeightClass.isPending ? "Menyimpan..." : "Simpan Kelas Berat"}
                </button>
                <button
                  type="button"
                  onClick={() => setShowAddWeight(false)}
                  className="text-xs text-slate-500 hover:text-slate-800"
                >
                  Batal
                </button>
              </div>
            </form>
          )}

          {editingWeight && (
            <form
              onSubmit={handleSaveEditWeight}
              className="mt-5 grid gap-4 rounded-2xl border border-teal-200 bg-teal-50/40 p-5 sm:grid-cols-4"
            >
              <label className="flex flex-col gap-1 sm:col-span-2">
                <span className="text-xs font-medium text-slate-600">Ubah Nama Kelas</span>
                <input
                  type="text"
                  required
                  value={editingWeight.weight_class_name}
                  onChange={(e) => setEditingWeight({ ...editingWeight, weight_class_name: e.target.value })}
                  className="h-11 rounded-xl border border-slate-200 bg-white px-3 text-sm outline-none focus:border-black"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-xs font-medium text-slate-600">Berat Awal (kg)</span>
                <input
                  type="number"
                  step="0.1"
                  min="1"
                  required
                  value={editingWeight.min_weight_kg}
                  onChange={(e) => setEditingWeight({ ...editingWeight, min_weight_kg: Number(e.target.value) })}
                  className="h-11 rounded-xl border border-slate-200 bg-white px-3 text-sm outline-none focus:border-black"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-xs font-medium text-slate-600">Berat Akhir (kg)</span>
                <input
                  type="number"
                  step="0.1"
                  min="1"
                  required
                  value={editingWeight.max_weight_kg}
                  onChange={(e) => setEditingWeight({ ...editingWeight, max_weight_kg: Number(e.target.value) })}
                  className="h-11 rounded-xl border border-slate-200 bg-white px-3 text-sm outline-none focus:border-black"
                />
              </label>

              {updateWeightClass.error && (
                <p className="text-xs text-red-500 sm:col-span-4">{updateWeightClass.error.message}</p>
              )}

              <div className="flex items-center gap-3 sm:col-span-4">
                <button
                  type="submit"
                  disabled={updateWeightClass.isPending}
                  className="h-10 rounded-full bg-black px-5 text-xs font-medium text-white hover:bg-neutral-800 disabled:opacity-40"
                >
                  {updateWeightClass.isPending ? "Menyimpan..." : "Simpan Perubahan"}
                </button>
                <button
                  type="button"
                  onClick={() => setEditingWeight(null)}
                  className="text-xs text-slate-500 hover:text-slate-800"
                >
                  Batal
                </button>
              </div>
            </form>
          )}

          {weightClasses.length === 0 ? (
            <div className="mt-6 flex flex-col items-center py-6 text-center">
              <Scale size={28} className="text-slate-300" />
              <p className="mt-2 text-sm text-slate-500">Belum ada kelas berat badan pada golongan umur ini.</p>
            </div>
          ) : (
            <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {weightClasses.map((wc) => (
                <article
                  key={wc.id}
                  className="flex items-center justify-between rounded-2xl border border-slate-200 p-4"
                >
                  <div>
                    <p className="text-sm font-semibold text-slate-900">{wc.weight_class_name}</p>
                    <p className="mt-0.5 text-xs font-medium text-teal-700">
                      {wc.min_weight_kg} kg – {wc.max_weight_kg} kg
                    </p>
                    <p className="mt-1 text-[11px] text-slate-400">{Number(wc.memberCount ?? 0)} atlet</p>
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      title="Ubah kelas berat"
                      onClick={() => {
                        updateWeightClass.reset();
                        setEditingWeight(wc);
                      }}
                      className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-800"
                    >
                      <Pencil size={14} />
                    </button>
                    <button
                      type="button"
                      title="Hapus kelas berat"
                      disabled={deleteWeightClass.isPending}
                      onClick={() => {
                        if (window.confirm(`Hapus kelas berat "${wc.weight_class_name}"?`)) {
                          deleteWeightClass.mutate(wc.id);
                        }
                      }}
                      className="rounded-lg p-2 text-slate-400 hover:bg-rose-50 hover:text-rose-500"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      ) : (
        <section className="rounded-3xl bg-white p-6 shadow-sm sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Kategori Seni (TGR)</h2>
              <p className="text-xs text-slate-400">
                Tambahkan kategori Tunggal, Ganda, dan/atau Regu pada golongan umur ini.
              </p>
            </div>
            {availableSeniOptions.length > 0 && (
              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={selectedSeniCat || availableSeniOptions[0]}
                  onChange={(e) => setSelectedSeniCat(e.target.value as SeniCategoryName)}
                  className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 outline-none focus:border-black"
                >
                  {availableSeniOptions.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  disabled={createSeniCategory.isPending}
                  onClick={() => {
                    createSeniCategory.reset();
                    createSeniCategory.mutate((selectedSeniCat || availableSeniOptions[0]) as SeniCategoryName);
                  }}
                  className={primaryButton}
                >
                  <Plus size={16} />
                  {createSeniCategory.isPending ? "Menambahkan..." : "Tambah Kategori TGR"}
                </button>
              </div>
            )}
          </div>

          {createSeniCategory.error && (
            <p className="mt-3 text-xs text-red-500">{createSeniCategory.error.message}</p>
          )}

          {seniCategories.length === 0 ? (
            <div className="mt-6 flex flex-col items-center py-6 text-center">
              <Tag size={28} className="text-slate-300" />
              <p className="mt-2 text-sm text-slate-500">Belum ada kategori TGR pada golongan umur ini.</p>
            </div>
          ) : (
            <div className="mt-6 grid gap-3 sm:grid-cols-3">
              {seniCategories.map((sc) => (
                <article
                  key={sc.id}
                  className="flex items-center justify-between rounded-2xl border border-slate-200 p-4"
                >
                  <div>
                    <p className="text-sm font-semibold text-slate-900">{sc.category_name}</p>
                    <p className="mt-1 text-[11px] text-slate-400">{Number(sc.memberCount ?? 0)} atlet</p>
                  </div>
                  <button
                    type="button"
                    title="Hapus kategori TGR"
                    disabled={deleteSeniCategory.isPending}
                    onClick={() => {
                      if (window.confirm(`Hapus kategori "${sc.category_name}"?`)) {
                        deleteSeniCategory.mutate(sc.id);
                      }
                    }}
                    className="rounded-lg p-2 text-slate-400 hover:bg-rose-50 hover:text-rose-500"
                  >
                    <Trash2 size={14} />
                  </button>
                </article>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Panel Anggota Golongan Umur */}
      <section className="rounded-3xl bg-white p-6 shadow-sm sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Anggota Golongan Umur</h2>
            <p className="text-xs text-slate-400">
              {isTanding
                ? "Daftarkan pengguna aktif ke golongan umur ini dan pilih kelas berat badannya (opsional)."
                : "Daftarkan pengguna aktif ke golongan umur ini dan pilih kategori TGR-nya (opsional)."}
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              assignMembers.reset();
              setShowAssign((v) => !v);
            }}
            className={primaryButton}
          >
            <Plus size={16} />
            {showAssign ? "Tutup Pilihan" : "Daftarkan Pengguna"}
          </button>
        </div>

        {showAssign && (
          <div className="mt-5 rounded-2xl border border-slate-200 bg-slate-50 p-5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                <label className="relative w-full sm:w-64">
                  <input
                    value={userSearch}
                    onChange={(e) => setUserSearch(e.target.value)}
                    placeholder="Cari atau pilih atlet aktif terdaftar..."
                    className="h-10 w-full rounded-xl border border-slate-200 bg-white pl-3 pr-9 text-xs outline-none focus:border-black"
                  />
                  <Search size={14} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-slate-400" />
                </label>

                {isTanding ? (
                  <select
                    value={assignWeightId}
                    onChange={(e) => setAssignWeightId(e.target.value)}
                    className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-xs text-slate-700 outline-none focus:border-black"
                  >
                    <option value="">Tanpa Kelas Berat / Umum</option>
                    {weightClasses.map((wc) => (
                      <option key={wc.id} value={wc.id}>
                        {wc.weight_class_name} ({wc.min_weight_kg}–{wc.max_weight_kg} kg)
                      </option>
                    ))}
                  </select>
                ) : (
                  <select
                    value={assignSeniCatId}
                    onChange={(e) => setAssignSeniCatId(e.target.value)}
                    className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-xs text-slate-700 outline-none focus:border-black"
                  >
                    <option value="">Tanpa Kategori TGR / Umum</option>
                    {seniCategories.map((sc) => (
                      <option key={sc.id} value={sc.id}>
                        {sc.category_name}
                      </option>
                    ))}
                  </select>
                )}
              </div>

              <button
                type="button"
                disabled={selectedIds.length === 0 || assignMembers.isPending}
                onClick={() =>
                  assignMembers.mutate({
                    ids: selectedIds,
                    weightClassId: isTanding ? assignWeightId || null : null,
                    seniCategoryId: !isTanding ? assignSeniCatId || null : null,
                  })
                }
                className="h-10 rounded-full bg-black px-5 text-xs font-medium text-white hover:bg-neutral-800 disabled:opacity-40"
              >
                {assignMembers.isPending
                  ? "Mendaftarkan..."
                  : `Tambahkan ${selectedIds.length} Pengguna Terpilih`}
              </button>
            </div>

            {assignMembers.error && <p className="mt-3 text-xs text-red-500">{assignMembers.error.message}</p>}

            {candidateUsers.length === 0 ? (
              <p className="mt-4 text-xs text-slate-400">
                Belum ada atlet aktif yang mendaftar atau semua atlet aktif sudah terdaftar di golongan umur ini.
              </p>
            ) : (
              <div className="mt-4 grid max-h-64 gap-2 overflow-y-auto sm:grid-cols-2 lg:grid-cols-3">
                {candidateUsers.map((u) => {
                  const picked = selectedIds.includes(u.id);
                  return (
                    <button
                      key={u.id}
                      type="button"
                      onClick={() => toggleUser(u.id)}
                      style={picked ? { borderColor: "var(--admin-btn-bg)" } : undefined}
                      className={`flex items-center gap-3 rounded-xl border p-2.5 text-left transition ${
                        picked ? "border-black bg-black text-white" : "border-slate-200 bg-white hover:bg-slate-100"
                      }`}
                    >
                      <Avatar image={u.image} name={u.username} inverted={picked} className="size-8 rounded-full text-xs" />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-xs font-medium">{u.username}</p>
                        <p className={`truncate text-[10px] ${picked ? "text-white/70" : "text-slate-400"}`}>
                          {u.email}
                        </p>
                      </div>
                      {picked && <Check size={14} />}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {members.length === 0 ? (
          <div className="mt-6 flex flex-col items-center py-8 text-center">
            <Users size={30} className="text-slate-300" />
            <p className="mt-2 text-sm text-slate-500">Belum ada anggota pada golongan umur ini.</p>
          </div>
        ) : (
          <div className="mt-6 overflow-x-auto">
            <table className="w-full min-w-140 text-left text-xs">
              <thead className="text-slate-400">
                <tr>
                  <th className="py-2 font-normal">Pengguna</th>
                  <th className="py-2 font-normal">Email</th>
                  <th className="py-2 font-normal">{isTanding ? "Kelas Berat Badan" : "Kategori TGR"}</th>
                  <th className="py-2 font-normal">Status Akun</th>
                  <th className="py-2 text-right font-normal">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {members.map((m) => (
                  <tr key={m.id} className="border-t border-slate-100">
                    <td className="py-3 pr-3">
                      <div className="flex items-center gap-3">
                        <Avatar image={m.image} name={m.username ?? "?"} className="size-9 rounded-full" />
                        <Link
                          to={`/detail-pengguna/${m.user_id}`}
                          className="font-medium text-slate-900 hover:underline"
                        >
                          {m.username ?? "Pengguna"}
                        </Link>
                      </div>
                    </td>
                    <td className="py-3 pr-3 text-slate-500">{m.email ?? "–"}</td>
                    <td className="py-3 pr-3">
                      {m.weight_class_name ? (
                        <span className="rounded-full bg-teal-50 px-2.5 py-1 text-[11px] font-medium text-teal-700">
                          {m.weight_class_name} ({m.min_weight_kg}–{m.max_weight_kg} kg)
                        </span>
                      ) : m.seni_category_name ? (
                        <span className="rounded-full bg-amber-50 px-2.5 py-1 text-[11px] font-medium text-amber-700">
                          {m.seni_category_name}
                        </span>
                      ) : (
                        <span className="text-slate-400">Umum / Tidak spesifik</span>
                      )}
                    </td>
                    <td className="py-3 pr-3">
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${
                          m.activation_status === "Active"
                            ? "bg-teal-50 text-teal-700"
                            : "bg-rose-50 text-rose-600"
                        }`}
                      >
                        {m.activation_status === "Active" ? "Aktif" : "Nonaktif"}
                      </span>
                    </td>
                    <td className="py-3 text-right">
                      <button
                        type="button"
                        disabled={removeMember.isPending}
                        onClick={() => {
                          if (window.confirm(`Keluarkan ${m.username ?? "pengguna ini"} dari kelas?`)) {
                            removeMember.mutate(m.user_id);
                          }
                        }}
                        className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs text-rose-600 hover:bg-rose-50"
                      >
                        <UserMinus size={14} />
                        Keluarkan
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
