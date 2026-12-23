import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  CalendarOff,
  Check,
  ClipboardList,
  Clock,
  Copy,
  FileDown,
  Pencil,
  Plus,
  Printer,
  Save,
  Trash2,
  UserMinus,
  Users,
  X,
} from "lucide-react";
import Avatar from "@/components/ui/Avatar";
import Breadcrumb from "@/components/ui/Breadcrumb";
import DetailHero from "@/components/ui/DetailHero";
import { DetailError, DetailSkeleton } from "@/components/ui/PageState";
import { primaryButton } from "@/components/ui/FormStyles";
import {
  invalidateCoaching,
  useClassDetail,
  useClasses,
  useProgramDetail,
  useTrainings,
} from "@/hooks/useCoaching";
import { useUsers } from "@/hooks/useUserData";
import type { ApiError } from "@/repository/AuthRepository";
import {
  ProgramRepository,
  type AttendanceStatus,
  type PeriodType,
  type ProgramSchedule,
  type ProgramStatus,
  type ScheduleSlot,
} from "@/repository/CoachingRepository";
import { formatDate, formatShortDate } from "@/utils/format";

const SLOTS: ScheduleSlot[] = ["Pagi", "Siang", "Sore"];

const DEFAULT_SLOT_TIME: Record<ScheduleSlot, { start: string; end: string }> = {
  Pagi: { start: "06:00", end: "08:00" },
  Siang: { start: "13:00", end: "15:00" },
  Sore: { start: "16:00", end: "18:00" },
};

const PERIOD_LABEL: Record<PeriodType, string> = {
  Daily: "Harian",
  Weekly: "Mingguan",
  Monthly: "Bulanan",
};

const STATUS_LABEL: Record<ProgramStatus, string> = {
  Draft: "Draf",
  Published: "Terbit",
  Archived: "Arsip",
};

const enumerateDates = (startYmd: string, endYmd: string): string[] => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(startYmd) || !/^\d{4}-\d{2}-\d{2}$/.test(endYmd) || startYmd > endYmd) {
    return [];
  }
  const dates: string[] = [];
  const cursor = new Date(`${startYmd}T00:00:00Z`);
  const end = new Date(`${endYmd}T00:00:00Z`);
  while (cursor <= end && dates.length <= 366) {
    dates.push(cursor.toISOString().slice(0, 10));
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  return dates;
};

const isSunday = (ymd: string) => new Date(`${ymd}T00:00:00Z`).getUTCDay() === 0;

const dayNameId = (ymd: string) =>
  new Intl.DateTimeFormat("id-ID", { weekday: "long", timeZone: "UTC" }).format(new Date(`${ymd}T00:00:00Z`));

const trimTime = (t: string) => (t.length >= 5 ? t.slice(0, 5) : t);

export default function ProgramDetailOverview() {
  const { programId = "" } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const { data: program, isPending, isError, error, refetch } = useProgramDetail(programId);
  const { data: trainingsRes } = useTrainings({ page: 1, limit: 200 });
  const trainings = trainingsRes?.data ?? [];

  const { data: classDetail } = useClassDetail(program?.class_id || undefined);
  const { data: classesRes } = useClasses({ page: 1, limit: 100 });
  const classes = classesRes?.data ?? [];
  const { data: allUsersRes } = useUsers({ page: 1, limit: 100, status: "Active" });
  const allActiveUsers = allUsersRes?.data ?? [];

  // Schedule state (keyed by "YYYY-MM-DD|Slot")
  const [draftSchedules, setDraftSchedules] = useState<ProgramSchedule[]>([]);
  const [scheduleMsg, setScheduleMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  // Program metadata edit state
  const [editingMeta, setEditingMeta] = useState(false);
  const [metaName, setMetaName] = useState("");
  const [metaDesc, setMetaDesc] = useState("");
  const [metaIsPublic, setMetaIsPublic] = useState(false);
  const [metaClassId, setMetaClassId] = useState("");
  const [metaPeriod, setMetaPeriod] = useState<PeriodType>("Weekly");
  const [metaStart, setMetaStart] = useState("");
  const [metaEnd, setMetaEnd] = useState("");
  const [metaAgeGroupId, setMetaAgeGroupId] = useState("");
  const [metaWeightClassId, setMetaWeightClassId] = useState("");
  const [metaSeniCategoryId, setMetaSeniCategoryId] = useState("");

  // Participant enrollment UI state
  const [showEnroll, setShowEnroll] = useState(false);
  const [selectedUserIds, setSelectedUserIds] = useState<string[]>([]);

  // Face-to-face attendance modal state
  const [attendanceTarget, setAttendanceTarget] = useState<{
    scheduleId: string;
    date: string;
    slot: string;
    trainingName: string;
  } | null>(null);
  const [attendanceDraft, setAttendanceDraft] = useState<Record<string, { status: AttendanceStatus | ""; notes: string }>>({});
  const [attendanceError, setAttendanceError] = useState("");
  const [exportingCsv, setExportingCsv] = useState(false);

  const duplicateMutation = useMutation({
    mutationFn: () => ProgramRepository.duplicate(programId),
    onSuccess: async (res) => {
      await invalidateCoaching(queryClient);
      if (res.data?.id) navigate(`/detail-jurnal/${res.data.id}`);
    },
  });

  const saveAttendanceMutation = useMutation<
    unknown,
    ApiError,
    { scheduleId: string; items: { user_id: string; status: AttendanceStatus | ""; notes?: string }[] }
  >({
    mutationFn: ({ scheduleId, items }) => ProgramRepository.saveAttendances(programId, scheduleId, items),
    onSuccess: async () => {
      await invalidateCoaching(queryClient);
      setAttendanceTarget(null);
      setAttendanceError("");
    },
    onError: (err) => setAttendanceError(err.message),
  });

  useEffect(() => {
    if (!program) return;
    setDraftSchedules(
      (program.schedules ?? []).map((s) => ({
        schedule_date: s.schedule_date,
        slot: s.slot,
        start_time: trimTime(s.start_time),
        end_time: trimTime(s.end_time),
        training_id: s.training_id,
        notes: s.notes ?? "",
        session_focus: s.session_focus ?? "",
        coach_evaluation: s.coach_evaluation ?? "",
      }))
    );
  }, [program]);

  const saveSchedulesMutation = useMutation<unknown, ApiError, ProgramSchedule[]>({
    mutationFn: (schedules) => ProgramRepository.saveSchedules(programId, schedules),
    onSuccess: async () => {
      await invalidateCoaching(queryClient);
      setScheduleMsg({ type: "ok", text: "Jadwal program berhasil disimpan." });
    },
    onError: (err) => setScheduleMsg({ type: "err", text: err.message }),
  });

  const updateStatusMutation = useMutation<unknown, ApiError, ProgramStatus>({
    mutationFn: (status) => ProgramRepository.updateStatus(programId, status),
    onSuccess: () => invalidateCoaching(queryClient),
  });

  const updateMetaMutation = useMutation<unknown, ApiError, void>({
    mutationFn: () =>
      ProgramRepository.update(programId, {
        program_name: metaName.trim(),
        program_description: metaDesc.trim() || null,
        is_public: metaIsPublic,
        class_id: metaClassId || null,
        period_type: metaPeriod,
        start_date: metaStart,
        end_date: metaEnd,
        age_group_id: metaClassId && metaAgeGroupId ? metaAgeGroupId : null,
        weight_class_id: metaClassId && isTanding && metaAgeGroupId && metaWeightClassId ? metaWeightClassId : null,
        seni_category_id: metaClassId && !isTanding && metaAgeGroupId && metaSeniCategoryId ? metaSeniCategoryId : null,
      }),
    onSuccess: async () => {
      await invalidateCoaching(queryClient);
      setEditingMeta(false);
    },
  });

  const enrollMutation = useMutation<unknown, ApiError, string[]>({
    mutationFn: (ids) => ProgramRepository.enrollUsers(programId, ids),
    onSuccess: async () => {
      await invalidateCoaching(queryClient);
      setSelectedUserIds([]);
      setShowEnroll(false);
    },
  });

  const removeEnrollmentMutation = useMutation<unknown, ApiError, string>({
    mutationFn: (userId) => ProgramRepository.removeEnrollment(programId, userId),
    onSuccess: () => invalidateCoaching(queryClient),
  });

  const dates = useMemo(
    () => (program ? enumerateDates(program.start_date, program.end_date) : []),
    [program]
  );

  const enrolledIds = useMemo(
    () => new Set((program?.enrollments ?? []).map((e) => e.user_id)),
    [program?.enrollments]
  );

  const eligibleMembers = useMemo(() => {
    if (program?.is_public) {
      return allActiveUsers
        .filter((u) => u.activation_status === "Active" && !enrolledIds.has(u.id))
        .map((u) => ({
          user_id: u.id,
          username: u.username,
          email: u.email ?? null,
          image: u.image ?? null,
          age_group_name: u.email ?? "Pesilat Umum",
          weight_class_name: null as string | null,
          seni_category_name: null as string | null,
        }));
    }
    const members = classDetail?.members ?? [];
    return members.filter((m) => {
      if (m.activation_status !== "Active") return false;
      if (program?.age_group_id && m.age_group_id !== program.age_group_id) return false;
      if (program?.weight_class_id && m.weight_class_id !== program.weight_class_id) return false;
      if (program?.seni_category_id && m.seni_category_id !== program.seni_category_id) return false;
      if (enrolledIds.has(m.user_id)) return false;
      return true;
    });
  }, [program?.is_public, allActiveUsers, classDetail?.members, program?.age_group_id, program?.weight_class_id, program?.seni_category_id, enrolledIds]);

  if (isPending) return <DetailSkeleton />;
  if (isError || !program) {
    return (
      <DetailError
        error={error}
        notFound="Program pelatihan tidak ditemukan."
        backTo="/daftar-program"
        backLabel="Kembali ke daftar program"
        onRetry={refetch}
      />
    );
  }

  const addSlot = (date: string, slot: ScheduleSlot) => {
    setScheduleMsg(null);
    if (isSunday(date)) return;
    if (draftSchedules.some((s) => s.schedule_date === date && s.slot === slot)) return;
    const def = DEFAULT_SLOT_TIME[slot];
    setDraftSchedules((prev) => [
      ...prev,
      {
        schedule_date: date,
        slot,
        start_time: def.start,
        end_time: def.end,
        training_id: trainings[0]?.id ?? "",
        notes: "",
        session_focus: "",
        coach_evaluation: "",
      },
    ]);
  };

  const updateSlot = (date: string, slot: ScheduleSlot, patch: Partial<ProgramSchedule>) => {
    setScheduleMsg(null);
    setDraftSchedules((prev) =>
      prev.map((s) => (s.schedule_date === date && s.slot === slot ? { ...s, ...patch } : s))
    );
  };

  const removeSlot = (date: string, slot: ScheduleSlot) => {
    setScheduleMsg(null);
    setDraftSchedules((prev) => prev.filter((s) => !(s.schedule_date === date && s.slot === slot)));
  };

  const handleSaveSchedules = () => {
    setScheduleMsg(null);
    for (const s of draftSchedules) {
      if (!s.training_id) {
        setScheduleMsg({ type: "err", text: `Pilih latihan untuk sesi ${s.slot} pada ${formatDate(s.schedule_date)}.` });
        return;
      }
      if (!s.start_time || !s.end_time || s.start_time >= s.end_time) {
        setScheduleMsg({
          type: "err",
          text: `Jam mulai harus lebih kecil dari jam selesai pada sesi ${s.slot} (${formatDate(s.schedule_date)}).`,
        });
        return;
      }
    }
    saveSchedulesMutation.mutate(draftSchedules);
  };

  const openEditMeta = () => {
    setMetaName(program.program_name);
    setMetaDesc(program.program_description ?? "");
    setMetaIsPublic(Boolean(program.is_public));
    setMetaClassId(program.class_id ?? "");
    setMetaPeriod(program.period_type);
    setMetaStart(program.start_date);
    setMetaEnd(program.end_date);
    setMetaAgeGroupId(program.age_group_id ?? "");
    setMetaWeightClassId(program.weight_class_id ?? "");
    setMetaSeniCategoryId(program.seni_category_id ?? "");
    updateMetaMutation.reset();
    setEditingMeta((v) => !v);
  };

  const selectedMetaClass = classes.find((c) => c.id === metaClassId) ?? program.class;
  const isTanding = selectedMetaClass?.class_type === "Tanding";
  const classAgeGroups = classDetail?.age_groups ?? [];
  const selectedMetaAgeGroup = classAgeGroups.find((ag) => ag.id === metaAgeGroupId);
  const metaWeightClasses = selectedMetaAgeGroup?.weight_classes ?? [];
  const metaSeniCategories = selectedMetaAgeGroup?.seni_categories ?? [];

  const enrollments = program.enrollments ?? [];

  return (
    <div className="flex flex-col gap-6">
      <div className="admin-print-hide flex flex-wrap items-center justify-between gap-3">
        <Breadcrumb
          items={[
            { label: "Jurnal Kepelatihan", to: "/jurnal-kepelatihan" },
            { label: program.program_name },
          ]}
        />

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={exportingCsv}
            onClick={async () => {
              setExportingCsv(true);
              try {
                await ProgramRepository.exportCsv(program.id, program.program_name);
              } finally {
                setExportingCsv(false);
              }
            }}
            className="inline-flex h-10 items-center gap-1.5 rounded-full border border-slate-200 bg-white px-4 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            <FileDown size={14} />
            {exportingCsv ? "Mengekspor..." : "Unduh CSV"}
          </button>

          <button
            type="button"
            disabled={duplicateMutation.isPending}
            onClick={() => duplicateMutation.mutate()}
            className="inline-flex h-10 items-center gap-1.5 rounded-full border border-slate-200 bg-white px-4 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            <Copy size={14} />
            {duplicateMutation.isPending ? "Menyalin..." : "Duplikat"}
          </button>

          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex h-10 items-center gap-1.5 rounded-full border border-slate-200 bg-white px-4 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <Printer size={14} />
            Cetak Rekap
          </button>

          <button
            type="button"
            onClick={openEditMeta}
            className="inline-flex h-10 items-center gap-1.5 rounded-full border border-slate-200 bg-white px-4 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <Pencil size={14} />
            Ubah Info
          </button>

          {program.status !== "Published" && (
            <button
              type="button"
              disabled={updateStatusMutation.isPending}
              onClick={() => updateStatusMutation.mutate("Published")}
              className="h-10 rounded-full bg-teal-500 px-4 text-xs font-medium text-white hover:bg-teal-600 disabled:opacity-50"
            >
              Terbitkan Jurnal
            </button>
          )}
          {program.status !== "Draft" && (
            <button
              type="button"
              disabled={updateStatusMutation.isPending}
              onClick={() => updateStatusMutation.mutate("Draft")}
              className="h-10 rounded-full border border-slate-200 bg-white px-4 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              Simpan sebagai Draf
            </button>
          )}
          {program.status !== "Archived" && (
            <button
              type="button"
              disabled={updateStatusMutation.isPending}
              onClick={() => updateStatusMutation.mutate("Archived")}
              className="h-10 rounded-full border border-amber-200 bg-amber-50 px-4 text-xs font-medium text-amber-700 hover:bg-amber-100"
            >
              Arsipkan
            </button>
          )}
        </div>
      </div>

      <DetailHero
        image={program.class?.class_image}
        eyebrow={`${program.is_public ? "Jurnal Umum · " : ""}${
          program.class?.class_name
            ? `${program.class.class_name} (${program.class.class_type})${
                program.age_group ? ` · ${program.age_group.age_group_name}` : " · Semua Golongan Umur"
              }`
            : "Terbuka untuk semua pesilat"
        }${
          program.weight_class
            ? ` · ${program.weight_class.weight_class_name} (${program.weight_class.min_weight_kg}–${program.weight_class.max_weight_kg} kg)`
            : ""
        }${program.seni_category ? ` · ${program.seni_category.category_name}` : ""}`}
        title={program.program_name}
        description={program.program_description ?? undefined}
        stats={[
          STATUS_LABEL[program.status],
          ...(program.is_public ? ["Umum"] : []),
          PERIOD_LABEL[program.period_type],
          `${formatShortDate(program.start_date)} – ${formatShortDate(program.end_date)}`,
          `${enrollments.length} peserta`,
        ]}
      />

      {editingMeta && (
        <section className="rounded-3xl bg-white p-6 shadow-sm">
          <h2 className="text-sm font-semibold text-slate-900">Ubah Informasi Jurnal</h2>
          <div className="mt-4 grid max-w-2xl gap-4 sm:grid-cols-2">
            <label className="flex flex-col gap-1 sm:col-span-2">
              <span className="text-xs font-medium text-slate-600">Judul Jurnal</span>
              <input
                type="text"
                value={metaName}
                onChange={(e) => setMetaName(e.target.value)}
                className="h-11 rounded-xl border border-slate-200 px-3 text-sm outline-none focus:border-black"
              />
            </label>
            <label className="flex items-start gap-2.5 sm:col-span-2 rounded-xl border border-slate-200 bg-slate-50 p-3 cursor-pointer">
              <input
                type="checkbox"
                checked={metaIsPublic}
                onChange={(e) => setMetaIsPublic(e.target.checked)}
                className="mt-0.5 size-4 rounded border-slate-300"
              />
              <span className="text-xs text-slate-700">
                <strong className="font-semibold text-slate-900">Jurnal Umum</strong> — terbuka untuk diikuti oleh siapa pun (mandiri maupun didaftarkan pelatih).
              </span>
            </label>
            <label className="flex flex-col gap-1 sm:col-span-2">
              <span className="text-xs font-medium text-slate-600">
                {metaIsPublic ? "Kelas (Opsional)" : "Kelas"}
              </span>
              <select
                value={metaClassId}
                onChange={(e) => {
                  setMetaClassId(e.target.value);
                  setMetaAgeGroupId("");
                  setMetaWeightClassId("");
                  setMetaSeniCategoryId("");
                }}
                className="h-11 rounded-xl border border-slate-200 bg-white px-3 text-sm outline-none focus:border-black"
              >
                <option value="">{metaIsPublic ? "-- Tanpa Kelas (Umum) --" : "-- Pilih Kelas --"}</option>
                {classes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.class_name} ({c.class_type})
                  </option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-xs font-medium text-slate-600">Periode</span>
              <select
                value={metaPeriod}
                onChange={(e) => setMetaPeriod(e.target.value as PeriodType)}
                className="h-11 rounded-xl border border-slate-200 px-3 text-sm outline-none focus:border-black"
              >
                <option value="Daily">Harian</option>
                <option value="Weekly">Mingguan</option>
                <option value="Monthly">Bulanan</option>
              </select>
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-xs font-medium text-slate-600">Golongan Umur (Opsional)</span>
              <select
                value={metaAgeGroupId}
                onChange={(e) => {
                  setMetaAgeGroupId(e.target.value);
                  setMetaWeightClassId("");
                  setMetaSeniCategoryId("");
                }}
                className="h-11 rounded-xl border border-slate-200 bg-white px-3 text-sm outline-none focus:border-black"
              >
                <option value="">Semua Golongan Umur</option>
                {classAgeGroups.map((ag) => (
                  <option key={ag.id} value={ag.id}>
                    {ag.age_group_name}
                  </option>
                ))}
              </select>
            </label>
            {isTanding ? (
              <label className="flex flex-col gap-1 sm:col-span-2">
                <span className="text-xs font-medium text-slate-600">Kelas Berat Badan (Opsional)</span>
                <select
                  disabled={!metaAgeGroupId || metaWeightClasses.length === 0}
                  value={metaWeightClassId}
                  onChange={(e) => setMetaWeightClassId(e.target.value)}
                  className="h-11 rounded-xl border border-slate-200 bg-white px-3 text-sm outline-none focus:border-black disabled:bg-slate-50"
                >
                  <option value="">
                    {!metaAgeGroupId
                      ? "Pilih golongan umur dahulu"
                      : metaWeightClasses.length === 0
                        ? "Belum ada kelas berat badan"
                        : "Semua Kelas Berat Badan"}
                  </option>
                  {metaWeightClasses.map((wc) => (
                    <option key={wc.id} value={wc.id}>
                      {wc.weight_class_name} ({wc.min_weight_kg}–{wc.max_weight_kg} kg)
                    </option>
                  ))}
                </select>
              </label>
            ) : (
              <label className="flex flex-col gap-1 sm:col-span-2">
                <span className="text-xs font-medium text-slate-600">Kategori TGR (Opsional)</span>
                <select
                  disabled={!metaAgeGroupId || metaSeniCategories.length === 0}
                  value={metaSeniCategoryId}
                  onChange={(e) => setMetaSeniCategoryId(e.target.value)}
                  className="h-11 rounded-xl border border-slate-200 bg-white px-3 text-sm outline-none focus:border-black disabled:bg-slate-50"
                >
                  <option value="">
                    {!metaAgeGroupId
                      ? "Pilih golongan umur dahulu"
                      : metaSeniCategories.length === 0
                        ? "Belum ada kategori TGR"
                        : "Semua Kategori TGR"}
                  </option>
                  {metaSeniCategories.map((sc) => (
                    <option key={sc.id} value={sc.id}>
                      {sc.category_name}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <label className="flex flex-col gap-1">
              <span className="text-xs font-medium text-slate-600">Tanggal Mulai</span>
              <input
                type="date"
                value={metaStart}
                onChange={(e) => setMetaStart(e.target.value)}
                className="h-11 rounded-xl border border-slate-200 px-3 text-sm outline-none focus:border-black"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-xs font-medium text-slate-600">Tanggal Selesai</span>
              <input
                type="date"
                value={metaEnd}
                onChange={(e) => setMetaEnd(e.target.value)}
                className="h-11 rounded-xl border border-slate-200 px-3 text-sm outline-none focus:border-black"
              />
            </label>
            <label className="flex flex-col gap-1 sm:col-span-2">
              <span className="text-xs font-medium text-slate-600">Deskripsi</span>
              <textarea
                rows={3}
                value={metaDesc}
                onChange={(e) => setMetaDesc(e.target.value)}
                className="rounded-xl border border-slate-200 p-3 text-sm outline-none focus:border-black"
              />
            </label>
          </div>
          {updateMetaMutation.error && (
            <p className="mt-3 text-xs text-red-500">{updateMetaMutation.error.message}</p>
          )}
          <div className="mt-4 flex gap-3">
            <button
              type="button"
              disabled={updateMetaMutation.isPending}
              onClick={() => updateMetaMutation.mutate()}
              className={primaryButton}
            >
              {updateMetaMutation.isPending ? "Menyimpan..." : "Simpan Perubahan"}
            </button>
            <button
              type="button"
              onClick={() => setEditingMeta(false)}
              className="text-xs text-slate-500 hover:text-slate-800"
            >
              Batal
            </button>
          </div>
        </section>
      )}

      {/* Catatan Agenda & Jadwal Harian Jurnal */}
      <section className="rounded-3xl bg-white p-6 shadow-sm sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Agenda & Catatan Sesi Jurnal</h2>
            <p className="text-xs text-slate-400">
              Setiap hari maksimal 3 sesi (<span className="font-medium text-slate-600">Pagi, Siang, Sore</span>) beserta fokus materi, instruksi atlet, dan evaluasi pelatih.{" "}
              <span className="font-medium text-rose-500">Hari Minggu otomatis dikunci (Libur).</span>
            </p>
          </div>

          <button
            type="button"
            disabled={saveSchedulesMutation.isPending}
            onClick={handleSaveSchedules}
            className={`admin-print-hide ${primaryButton}`}
          >
            <Save size={16} />
            {saveSchedulesMutation.isPending ? "Menyimpan Jurnal..." : "Simpan Agenda Jurnal"}
          </button>
        </div>

        {scheduleMsg && (
          <div
            role="alert"
            className={`mt-4 rounded-2xl px-4 py-3 text-xs font-medium ${
              scheduleMsg.type === "ok" ? "bg-teal-50 text-teal-700" : "bg-rose-50 text-rose-600"
            }`}
          >
            {scheduleMsg.text}
          </div>
        )}

        <div className="mt-6 flex flex-col gap-4">
          {dates.map((date) => {
            const sunday = isSunday(date);
            const daySlots = draftSchedules.filter((s) => s.schedule_date === date);

            return (
              <div
                key={date}
                className={`rounded-2xl border p-4 ${
                  sunday ? "border-rose-200 bg-rose-50/40" : "border-slate-200 bg-slate-50/40"
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold capitalize text-slate-900">
                      {dayNameId(date)}, {formatDate(date)}
                    </span>
                    {sunday && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 px-2.5 py-0.5 text-[11px] font-medium text-rose-700">
                        <CalendarOff size={12} />
                        Libur — Hari Minggu
                      </span>
                    )}
                  </div>

                  {!sunday && (
                    <div className="flex flex-wrap gap-1.5">
                      {SLOTS.map((slot) => {
                        const exists = daySlots.some((s) => s.slot === slot);
                        return (
                          <button
                            key={slot}
                            type="button"
                            disabled={exists || trainings.length === 0}
                            onClick={() => addSlot(date, slot)}
                            className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-medium transition ${
                              exists
                                ? "cursor-not-allowed bg-slate-200 text-slate-400"
                                : "bg-black text-white hover:bg-neutral-800 disabled:opacity-40"
                            }`}
                          >
                            <Plus size={12} />
                            {slot}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>

                {sunday ? (
                  <p className="mt-2 text-xs text-rose-600/80">
                    Jadwal hari Minggu dinonaktifkan untuk istirahat atlet.
                  </p>
                ) : daySlots.length === 0 ? (
                  <p className="mt-2 text-xs text-slate-400">
                    Belum ada sesi pada tanggal ini. Klik tombol + Pagi / + Siang / + Sore untuk menambahkan.
                  </p>
                ) : (
                  <div className="mt-4 grid gap-3 md:grid-cols-3">
                    {SLOTS.map((slotName) => {
                      const entry = daySlots.find((s) => s.slot === slotName);
                      if (!entry) return null;
                      const savedSlot = (program.schedules ?? []).find(
                        (s) => s.schedule_date === date && s.slot === slotName
                      );
                      const sum = savedSlot?.attendanceSummary;
                      const hasAttendance = Boolean(sum && (sum.Hadir + sum.Izin + sum.Sakit + sum.Alfa) > 0);

                      return (
                        <div key={slotName} className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-xs">
                          <div className="flex items-center justify-between">
                            <span className="inline-flex items-center gap-1.5 rounded-full bg-black px-2.5 py-0.5 text-[11px] font-medium text-white">
                              <Clock size={11} />
                              Sesi {entry.slot}
                            </span>
                            <button
                              type="button"
                              onClick={() => removeSlot(date, entry.slot)}
                              aria-label={`Hapus sesi ${entry.slot}`}
                              className="rounded-lg p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-500"
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>

                          <div className="mt-3 grid grid-cols-2 gap-2">
                            <label className="flex flex-col gap-1">
                              <span className="text-[11px] text-slate-500">Mulai</span>
                              <input
                                type="time"
                                value={entry.start_time}
                                onChange={(e) => updateSlot(date, entry.slot, { start_time: e.target.value })}
                                className="h-9 rounded-lg border border-slate-200 px-2 text-xs outline-none focus:border-black"
                              />
                            </label>
                            <label className="flex flex-col gap-1">
                              <span className="text-[11px] text-slate-500">Selesai</span>
                              <input
                                type="time"
                                value={entry.end_time}
                                onChange={(e) => updateSlot(date, entry.slot, { end_time: e.target.value })}
                                className="h-9 rounded-lg border border-slate-200 px-2 text-xs outline-none focus:border-black"
                              />
                            </label>
                          </div>

                          <label className="mt-2.5 flex flex-col gap-1">
                            <span className="text-[11px] text-slate-500">Materi Latihan</span>
                            <select
                              value={entry.training_id}
                              onChange={(e) => updateSlot(date, entry.slot, { training_id: e.target.value })}
                              className="h-9 rounded-lg border border-slate-200 bg-white px-2 text-xs outline-none focus:border-black"
                            >
                              <option value="">-- Pilih Latihan --</option>
                              {trainings.map((t) => (
                                <option key={t.id} value={t.id}>
                                  {t.training_name}
                                </option>
                              ))}
                            </select>
                          </label>

                          <label className="mt-2.5 flex flex-col gap-1">
                            <span className="text-[11px] text-slate-500">Fokus / Tujuan Sesi (Opsional)</span>
                            <input
                              type="text"
                              value={entry.session_focus ?? ""}
                              onChange={(e) => updateSlot(date, entry.slot, { session_focus: e.target.value })}
                              placeholder="mis. Mematangkan tendangan sabit & kuda-kuda"
                              className="h-9 rounded-lg border border-slate-200 px-2 text-xs outline-none focus:border-black"
                            />
                          </label>

                          <label className="mt-2.5 flex flex-col gap-1">
                            <span className="text-[11px] text-slate-500">Instruksi untuk Atlet (Opsional)</span>
                            <input
                              type="text"
                              value={entry.notes ?? ""}
                              onChange={(e) => updateSlot(date, entry.slot, { notes: e.target.value })}
                              placeholder="mis. Bawa pelindung badan, lakukan pemanasan 10 mnt"
                              className="h-9 rounded-lg border border-slate-200 px-2 text-xs outline-none focus:border-black"
                            />
                          </label>

                          <label className="mt-2.5 flex flex-col gap-1">
                            <span className="text-[11px] text-slate-500">Evaluasi / Refleksi Pelatih (Opsional)</span>
                            <textarea
                              rows={2}
                              value={entry.coach_evaluation ?? ""}
                              onChange={(e) => updateSlot(date, entry.slot, { coach_evaluation: e.target.value })}
                              placeholder="Catatan pelatih setelah sesi berjalan (kendala, progres atlet, tindak lanjut)..."
                              className="rounded-lg border border-slate-200 p-2 text-xs outline-none focus:border-black"
                            />
                          </label>

                          <div className="admin-print-hide mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2.5">
                            {savedSlot?.id ? (
                              <>
                                <button
                                  type="button"
                                  disabled={enrollments.length === 0}
                                  onClick={() => {
                                    const draft: Record<string, { status: AttendanceStatus | ""; notes: string }> = {};
                                    const existingMap = new Map((savedSlot.attendances ?? []).map((a) => [a.user_id, a]));
                                    for (const en of enrollments) {
                                      const ex = existingMap.get(en.user_id);
                                      draft[en.user_id] = {
                                        status: ex?.status ?? "",
                                        notes: ex?.notes ?? "",
                                      };
                                    }
                                    setAttendanceDraft(draft);
                                    setAttendanceError("");
                                    setAttendanceTarget({
                                      scheduleId: savedSlot.id!,
                                      date,
                                      slot: entry.slot,
                                      trainingName: savedSlot.training?.training_name ?? "Sesi Latihan",
                                    });
                                  }}
                                  className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-40"
                                >
                                  <ClipboardList size={12} />
                                  Absensi Tatap Muka
                                </button>
                                {hasAttendance && sum ? (
                                  <span className="text-[10px] text-slate-500">
                                    H:{sum.Hadir} · I:{sum.Izin} · S:{sum.Sakit} · A:{sum.Alfa}
                                  </span>
                                ) : enrollments.length === 0 ? (
                                  <span className="text-[10px] text-slate-400">Belum ada peserta</span>
                                ) : (
                                  <span className="text-[10px] text-slate-400">Belum diabsen</span>
                                )}
                              </>
                            ) : (
                              <span className="text-[10px] text-slate-400">Simpan jadwal untuk mengisi absensi sesi.</span>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Peserta Jurnal */}
      <section className="rounded-3xl bg-white p-6 shadow-sm sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Peserta Jurnal Kepelatihan</h2>
            <p className="text-xs text-slate-400">
              {program.is_public ? (
                <>
                  Ini adalah <span className="font-medium text-sky-700">Jurnal Umum</span>. Pesilat Tapak Suci mana pun dapat mendaftar sendiri atau didaftarkan langsung oleh pelatih.
                </>
              ) : (
                <>
                  Peserta diambil dari anggota aktif kelas{" "}
                  <span className="font-medium text-slate-600">{program.class?.class_name}</span>
                  {program.age_group ? ` (${program.age_group.age_group_name})` : ""}
                  {program.weight_class
                    ? ` · ${program.weight_class.weight_class_name} (${program.weight_class.min_weight_kg}–${program.weight_class.max_weight_kg} kg)`
                    : ""}
                  {program.seni_category ? ` · ${program.seni_category.category_name}` : ""}
                  . Peserta yang didaftarkan otomatis mendapat notifikasi jurnal latihan.
                </>
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              enrollMutation.reset();
              setShowEnroll((v) => !v);
            }}
            className={primaryButton}
          >
            <Plus size={16} />
            {showEnroll ? "Tutup Pilihan" : "Daftarkan Peserta"}
          </button>
        </div>

        {showEnroll && (
          <div className="mt-5 rounded-2xl border border-slate-200 bg-slate-50 p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs text-slate-600">
                Pilih anggota kelas yang memenuhi syarat ({eligibleMembers.length} tersedia):
              </p>
              <button
                type="button"
                disabled={selectedUserIds.length === 0 || enrollMutation.isPending}
                onClick={() => enrollMutation.mutate(selectedUserIds)}
                className="h-10 rounded-full bg-black px-5 text-xs font-medium text-white hover:bg-neutral-800 disabled:opacity-40"
              >
                {enrollMutation.isPending
                  ? "Mendaftarkan..."
                  : `Daftarkan ${selectedUserIds.length} Peserta`}
              </button>
            </div>

            {enrollMutation.error && <p className="mt-2 text-xs text-red-500">{enrollMutation.error.message}</p>}

            {eligibleMembers.length === 0 ? (
              <p className="mt-4 text-xs text-slate-400">
                Tidak ada anggota kelas/golongan umur/kelas berat badan aktif lagi yang belum terdaftar di program ini.
              </p>
            ) : (
              <div className="mt-4 grid max-h-60 gap-2 overflow-y-auto sm:grid-cols-2 lg:grid-cols-3">
                {eligibleMembers.map((m) => {
                  const picked = selectedUserIds.includes(m.user_id);
                  return (
                    <button
                      key={m.user_id}
                      type="button"
                      onClick={() =>
                        setSelectedUserIds((prev) =>
                          prev.includes(m.user_id) ? prev.filter((x) => x !== m.user_id) : [...prev, m.user_id]
                        )
                      }
                      style={picked ? { borderColor: "var(--admin-btn-bg)" } : undefined}
                      className={`flex items-center gap-3 rounded-xl border p-2.5 text-left transition ${
                        picked ? "border-black bg-black text-white" : "border-slate-200 bg-white hover:bg-slate-100"
                      }`}
                    >
                      <Avatar image={m.image} name={m.username ?? "?"} inverted={picked} className="size-8 rounded-full text-xs" />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-xs font-medium">{m.username}</p>
                        <p className={`truncate text-[10px] ${picked ? "text-white/70" : "text-slate-400"}`}>
                          {m.age_group_name ?? ""}
                          {m.weight_class_name ? ` · ${m.weight_class_name}` : ""}
                          {m.seni_category_name ? ` · ${m.seni_category_name}` : ""}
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

        {enrollments.length === 0 ? (
          <div className="mt-6 flex flex-col items-center py-8 text-center">
            <Users size={30} className="text-slate-300" />
            <p className="mt-2 text-sm text-slate-500">Belum ada peserta terdaftar pada program ini.</p>
          </div>
        ) : (
          <div className="mt-6 overflow-x-auto">
            <table className="w-full min-w-130 text-left text-xs">
              <thead className="text-slate-400">
                <tr>
                  <th className="py-2 font-normal">Peserta</th>
                  <th className="py-2 font-normal">Email</th>
                  <th className="py-2 font-normal">Status Akun</th>
                  <th className="py-2 text-right font-normal">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {enrollments.map((en) => (
                  <tr key={en.id} className="border-t border-slate-100">
                    <td className="py-3 pr-3">
                      <div className="flex items-center gap-3">
                        <Avatar image={en.image} name={en.username ?? "?"} className="size-9 rounded-full" />
                        <Link
                          to={`/detail-pengguna/${en.user_id}`}
                          className="font-medium text-slate-900 hover:underline"
                        >
                          {en.username ?? "Pengguna"}
                        </Link>
                      </div>
                    </td>
                    <td className="py-3 pr-3 text-slate-500">{en.email ?? "–"}</td>
                    <td className="py-3 pr-3">
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${
                          en.activation_status === "Active"
                            ? "bg-teal-50 text-teal-700"
                            : "bg-rose-50 text-rose-600"
                        }`}
                      >
                        {en.activation_status === "Active" ? "Aktif" : "Nonaktif"}
                      </span>
                    </td>
                    <td className="py-3 text-right">
                      <button
                        type="button"
                        disabled={removeEnrollmentMutation.isPending}
                        onClick={() => {
                          if (window.confirm(`Keluarkan ${en.username ?? "peserta ini"} dari program?`)) {
                            removeEnrollmentMutation.mutate(en.user_id);
                          }
                        }}
                        className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs text-rose-600 hover:bg-rose-50"
                      >
                        <UserMinus size={14} />
                        Hapus dari Program
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {attendanceTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4">
          <div className="flex max-h-[88vh] w-full max-w-2xl flex-col rounded-3xl bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-4">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Absensi Tatap Muka · Sesi {attendanceTarget.slot}
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  {formatDate(attendanceTarget.date)} — {attendanceTarget.trainingName}
                </p>
              </div>
              <button
                type="button"
                aria-label="Tutup modal absensi"
                onClick={() => setAttendanceTarget(null)}
                className="rounded-full p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X size={18} />
              </button>
            </div>

            <div className="mt-3 flex items-center justify-between gap-2">
              <span className="text-xs text-slate-500">
                Catat kehadiran atlet saat latihan lapangan tanpa aplikasi.
              </span>
              <button
                type="button"
                onClick={() => {
                  const next = { ...attendanceDraft };
                  for (const en of enrollments) {
                    next[en.user_id] = { status: "Hadir", notes: next[en.user_id]?.notes ?? "" };
                  }
                  setAttendanceDraft(next);
                }}
                className="rounded-full border border-teal-200 bg-teal-50 px-3 py-1 text-[11px] font-medium text-teal-700 hover:bg-teal-100"
              >
                Tandai Semua Hadir
              </button>
            </div>

            <div className="mt-3 flex-1 space-y-2.5 overflow-y-auto pr-1">
              {enrollments.map((en) => {
                const cur = attendanceDraft[en.user_id] ?? { status: "", notes: "" };
                return (
                  <div
                    key={en.user_id}
                    className="flex flex-col gap-2.5 rounded-2xl border border-slate-200 bg-slate-50/70 p-3 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="flex items-center gap-2.5">
                      <Avatar image={en.image} name={en.username ?? "Atlet"} className="size-9 rounded-full text-xs" />
                      <div>
                        <p className="text-xs font-semibold text-slate-900">{en.username ?? "Atlet"}</p>
                        <p className="text-[11px] text-slate-400">{en.email ?? "–"}</p>
                      </div>
                    </div>

                    <div className="flex flex-col gap-2 sm:items-end">
                      <div className="flex flex-wrap gap-1.5">
                        {(["Hadir", "Izin", "Sakit", "Alfa"] as AttendanceStatus[]).map((st) => {
                          const active = cur.status === st;
                          const activeClass =
                            st === "Hadir"
                              ? "border-teal-600 bg-teal-600 text-white"
                              : st === "Izin"
                                ? "border-sky-600 bg-sky-600 text-white"
                                : st === "Sakit"
                                  ? "border-amber-500 bg-amber-500 text-white"
                                  : "border-rose-600 bg-rose-600 text-white";
                          return (
                            <button
                              key={st}
                              type="button"
                              onClick={() =>
                                setAttendanceDraft((prev) => ({
                                  ...prev,
                                  [en.user_id]: {
                                    status: active ? "" : st,
                                    notes: prev[en.user_id]?.notes ?? "",
                                  },
                                }))
                              }
                              className={`rounded-full border px-2.5 py-1 text-[11px] font-medium transition ${
                                active
                                  ? activeClass
                                  : "border-slate-200 bg-white text-slate-600 hover:bg-slate-100"
                              }`}
                            >
                              {st}
                            </button>
                          );
                        })}
                      </div>
                      <input
                        type="text"
                        placeholder="Catatan kehadiran (opsional)..."
                        value={cur.notes}
                        onChange={(e) =>
                          setAttendanceDraft((prev) => ({
                            ...prev,
                            [en.user_id]: {
                              status: prev[en.user_id]?.status ?? "",
                              notes: e.target.value,
                            },
                          }))
                        }
                        className="h-8 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-[11px] outline-none focus:border-black sm:w-56"
                      />
                    </div>
                  </div>
                );
              })}
            </div>

            {attendanceError && <p className="mt-3 text-xs text-rose-600">{attendanceError}</p>}

            <div className="mt-4 flex justify-end gap-2 border-t border-slate-100 pt-4">
              <button
                type="button"
                onClick={() => setAttendanceTarget(null)}
                className="rounded-full px-4 py-2 text-xs font-medium text-slate-500 hover:bg-slate-100"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={saveAttendanceMutation.isPending}
                onClick={() => {
                  const items = enrollments.map((en) => ({
                    user_id: en.user_id,
                    status: attendanceDraft[en.user_id]?.status ?? "",
                    notes: attendanceDraft[en.user_id]?.notes?.trim() || undefined,
                  }));
                  saveAttendanceMutation.mutate({ scheduleId: attendanceTarget.scheduleId, items });
                }}
                className="rounded-full bg-black px-5 py-2 text-xs font-medium text-white hover:bg-neutral-800 disabled:opacity-50"
              >
                {saveAttendanceMutation.isPending ? "Menyimpan..." : "Simpan Absensi"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
