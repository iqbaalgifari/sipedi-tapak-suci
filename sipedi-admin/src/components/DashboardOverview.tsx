import { Link } from "react-router-dom";
import { Award, BookOpenText, ClipboardCheck, Dumbbell, Users } from "lucide-react";
import Avatar from "@/components/ui/Avatar";
import { useAppSelector } from "@/hooks/useAppDispatch";
import { useDashboard } from "@/hooks/useDashboard";
import { useProfile } from "@/hooks/useProfile";

const CLASS_TYPES = ["Tanding", "Seni"] as const;
type ClassType = (typeof CLASS_TYPES)[number];

const classColor: Record<ClassType, string> = {
  Tanding: "#2dd4bf",
  Seni: "#fbbf24",
};

const fmt = (n: number) => n.toLocaleString("id-ID");
const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();

const joinedLabel = (iso: string) => {
  const days = Math.round((startOfDay(new Date()) - startOfDay(new Date(iso))) / 86_400_000);
  if (days <= 0) return "Hari ini";
  if (days === 1) return "Kemarin";
  return `${days} hari lalu`;
};

const fullDate = (iso: string) =>
  new Date(iso).toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short" });

function Value({ value, loading }: { value?: number; loading: boolean }) {
  if (value !== undefined) return <>{fmt(value)}</>;
  return loading ? <span className="inline-block h-7 w-14 animate-pulse rounded bg-white/20 align-middle" /> : <>–</>;
}

function ClassDonut({ counts, loading }: { counts?: Record<ClassType, number>; loading: boolean }) {
  const radius = 40;
  const circumference = 2 * Math.PI * radius;
  const total = counts ? CLASS_TYPES.reduce((sum, d) => sum + counts[d], 0) : 0;

  const segments = CLASS_TYPES.reduce<{ type: ClassType; len: number; offset: number }[]>((acc, type) => {
    const len = total ? ((counts?.[type] ?? 0) / total) * circumference : 0;
    const last = acc[acc.length - 1];
    acc.push({ type, len, offset: last ? last.offset + last.len : 0 });
    return acc;
  }, []);

  return (
    <div className="relative mx-auto mt-5 size-40">
      <svg viewBox="0 0 100 100" className={`size-full -rotate-90 ${loading ? "animate-pulse" : ""}`}>
        <circle cx="50" cy="50" r={radius} fill="none" stroke="#525252" strokeWidth="12" />
        {segments.map(({ type, len, offset }) =>
          len > 0 ? (
            <circle
              key={type}
              cx="50"
              cy="50"
              r={radius}
              fill="none"
              stroke={classColor[type]}
              strokeWidth="12"
              strokeDasharray={`${len} ${circumference - len}`}
              strokeDashoffset={-offset}
            />
          ) : null
        )}
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-3xl font-bold">{counts ? fmt(total) : "–"}</span>
        <span className="text-[11px] text-white/70">kelas</span>
      </div>
    </div>
  );
}

const rowSkeleton = (
  <div className="flex animate-pulse items-center gap-3 py-2">
    <div className="size-10 rounded-xl bg-slate-200" />
    <div className="h-3 flex-1 rounded bg-slate-200" />
  </div>
);

export default function DashboardOverview() {
  const { data: profile } = useProfile();
  const tokenName = useAppSelector((state) => state.auth.user?.username);
  const username = profile?.username ?? tokenName ?? "Pelatih";

  const { data, isPending, isError, refetch } = useDashboard();
  const totals = data?.totals;
  const newUsers = data?.newUsers ?? [];
  const popular = data?.popularTrainings ?? [];

  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_20rem]">
      {isError && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-3xl bg-white p-4 shadow-sm xl:col-span-2">
          <p className="text-sm text-red-500">Data dashboard tidak dapat dimuat.</p>
          <button
            type="button"
            onClick={() => refetch()}
            className="rounded-full bg-black px-5 py-2 text-xs font-medium text-white hover:bg-neutral-800"
          >
            Coba lagi
          </button>
        </div>
      )}

      {/* Hero */}
      <section className="admin-hero-card relative overflow-hidden rounded-3xl bg-linear-to-br from-neutral-800 to-black p-6 text-white sm:p-8">
        <div
          className="pointer-events-none absolute -right-16 top-1/2 size-72 -translate-y-1/2 rounded-full opacity-90"
          style={{
            background:
              "radial-gradient(circle at 30% 30%, color-mix(in srgb, var(--admin-hero-text) 20%, var(--admin-hero-from)), var(--admin-hero-to) 65%)",
          }}
        />

        <div className="relative">
          <p className="text-lg font-medium">Ringkasan Dashboard</p>
          <h1 className="mt-2 text-3xl font-bold sm:text-5xl">Halo {username} 👋</h1>

          <div className="mt-8 grid gap-4 sm:grid-cols-3">
            <div className="rounded-2xl bg-white/10 p-5 backdrop-blur">
              <div className="flex items-center justify-between">
                <span className="flex size-9 items-center justify-center rounded-full bg-white/15">
                  <Award size={16} />
                </span>
                <p className="text-xs tracking-wide text-white/70">KELAS & JURNAL</p>
              </div>
              <div className="mt-4 grid grid-cols-2 gap-2">
                <div>
                  <p className="text-2xl font-bold sm:text-3xl">
                    <Value value={totals?.classes} loading={isPending} />
                  </p>
                  <p className="text-[11px] text-white/70">Kelas</p>
                </div>
                <div>
                  <p className="text-2xl font-bold sm:text-3xl">
                    <Value value={totals?.programs} loading={isPending} />
                  </p>
                  <p className="text-[11px] text-white/70">
                    Jurnal {totals ? `(${fmt(totals.publishedPrograms)} terbit)` : ""}
                  </p>
                </div>
              </div>
            </div>

            <div className="rounded-2xl bg-white/10 p-5 backdrop-blur">
              <div className="flex items-center justify-between">
                <span className="flex size-9 items-center justify-center rounded-full bg-white/15">
                  <Dumbbell size={16} />
                </span>
                <p className="text-xs tracking-wide text-white/70">MATERI LATIHAN</p>
              </div>
              <div className="mt-4 grid grid-cols-2 gap-2">
                <div>
                  <p className="text-2xl font-bold sm:text-3xl">
                    <Value value={totals?.trainings} loading={isPending} />
                  </p>
                  <p className="text-[11px] text-white/70">Latihan</p>
                </div>
                <div>
                  <p className="text-2xl font-bold sm:text-3xl">
                    <Value value={totals?.exercises} loading={isPending} />
                  </p>
                  <p className="text-[11px] text-white/70">Gerakan</p>
                </div>
              </div>
            </div>

            <div className="rounded-2xl bg-white/10 p-5 backdrop-blur">
              <div className="flex items-start justify-between">
                <span className="flex size-9 items-center justify-center rounded-full bg-white/15">
                  <Users size={16} />
                </span>
                <div className="text-right">
                  <p className="text-xs tracking-wide text-white/70">ATLET BINAAN</p>
                  <p className="mt-1 text-2xl font-bold sm:text-3xl">
                    <Value value={totals?.users} loading={isPending} />
                  </p>
                  <p className="text-xs text-white/70">
                    {totals ? `${fmt(totals.activeUsers)} aktif` : "Terdaftar"}
                    {data && (
                      <span className="ml-1 text-teal-300">
                        · +{fmt(data.newUsersCount)} minggu ini
                      </span>
                    )}
                  </p>
                  {totals?.pendingReviews !== undefined && (
                    <Link to="/pemeriksaan-latihan" className="mt-1 inline-block text-[11px] text-amber-300 hover:underline">
                      {fmt(totals.pendingReviews)} setoran menunggu dicek →
                    </Link>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Komposisi Kelas */}
      <section className="admin-hero-card rounded-3xl bg-linear-to-b from-neutral-800 to-black p-6 text-center text-white">
        <h2 className="text-lg font-medium">Komposisi Kelas</h2>
        <p className="mt-1 text-xs text-white/60">Distribusi kelas Tanding & Seni</p>

        <ClassDonut counts={data?.classComposition} loading={isPending} />

        <ul className="mx-auto mt-5 flex max-w-48 flex-col gap-2 text-sm">
          {CLASS_TYPES.map((type) => (
            <li key={type} className="flex items-center justify-between gap-3">
              <span className="flex items-center gap-2 text-white/80">
                <span className="size-2.5 rounded-full" style={{ backgroundColor: classColor[type] }} />
                Kelas {type}
              </span>
              <span className="font-semibold">{data ? fmt(data.classComposition[type]) : "–"}</span>
            </li>
          ))}
        </ul>

        <div className="mt-5 flex justify-center gap-2">
          <Link
            to="/daftar-kelas"
            className="admin-hero-cta inline-block rounded-lg px-4 py-2 text-xs font-medium transition"
          >
            Kelola Kelas
          </Link>
          <Link
            to="/jurnal-kepelatihan"
            className="inline-flex items-center gap-1 rounded-lg border border-white/20 px-3 py-2 text-xs font-medium hover:bg-white/10"
          >
            <BookOpenText size={13} />
            Jurnal
          </Link>
        </div>
      </section>

      {/* Pengguna Baru */}
      <section className="min-w-0 rounded-3xl bg-white p-6 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-semibold">Pengguna Baru</h2>
            <p className="text-xs text-slate-400">Didaftarkan dalam 7 hari terakhir</p>
          </div>
          {data && (
            <span className="rounded-full bg-slate-100 px-3 py-1 text-xs text-slate-500">
              {fmt(data.newUsersCount)} baru
            </span>
          )}
        </div>

        {isPending ? (
          <div className="mt-4">{rowSkeleton}{rowSkeleton}{rowSkeleton}</div>
        ) : newUsers.length === 0 ? (
          <p className="mt-6 py-6 text-center text-sm text-slate-400">
            {isError ? "Pengguna tidak dapat dimuat." : "Tidak ada pengguna baru dalam 7 hari terakhir."}
          </p>
        ) : (
          <>
            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-112 text-left text-xs">
                <thead className="text-slate-400">
                  <tr>
                    <th className="py-2 font-normal">Pengguna</th>
                    <th className="py-2 font-normal">Email</th>
                    <th className="py-2 font-normal">Status</th>
                    <th className="py-2 text-right font-normal">Terdaftar</th>
                  </tr>
                </thead>
                <tbody>
                  {newUsers.map((u) => (
                    <tr key={u.id} className="border-t border-slate-100">
                      <td className="py-3">
                        <div className="flex items-center gap-3">
                          <Avatar image={u.image} name={u.username} className="size-8 rounded-full text-xs" />
                          <Link to={`/detail-pengguna/${u.id}`} className="max-w-40 truncate font-medium hover:underline">
                            {u.username}
                          </Link>
                        </div>
                      </td>
                      <td className="py-3 text-slate-500">{u.email ?? "–"}</td>
                      <td className="py-3">
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${
                            u.activation_status === "Active"
                              ? "bg-teal-50 text-teal-700"
                              : "bg-slate-100 text-slate-500"
                          }`}
                        >
                          {u.activation_status === "Active" ? "Aktif" : "Nonaktif"}
                        </span>
                      </td>
                      <td className="py-3 text-right text-slate-500" title={fullDate(u.createdAt)}>
                        {joinedLabel(u.createdAt)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {data && data.newUsersCount > newUsers.length && (
              <p className="mt-3 text-xs text-slate-400">
                Menampilkan {newUsers.length} terbaru dari {fmt(data.newUsersCount)}.
              </p>
            )}
          </>
        )}
      </section>

      {/* Paling Sering Dimulai & Antrean Pemeriksaan */}
      <div className="flex flex-col gap-6">
        <section className="rounded-3xl bg-white p-6 shadow-sm">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="font-semibold">Setoran Latihan Terbaru</h2>
              <p className="text-xs text-slate-400">Bukti & log latihan mandiri atlet</p>
            </div>
            <Link to="/pemeriksaan-latihan" className="inline-flex items-center gap-1 text-xs font-medium text-brand hover:underline">
              <ClipboardCheck size={14} />
              Periksa semua
            </Link>
          </div>

          {isPending ? (
            <div className="mt-4">{rowSkeleton}{rowSkeleton}</div>
          ) : !(data?.recentSubmissions?.length) ? (
            <p className="mt-5 py-4 text-center text-xs text-slate-400">Belum ada setoran latihan dari atlet Anda.</p>
          ) : (
            <ul className="mt-4 flex flex-col gap-3">
              {data.recentSubmissions.map((s) => (
                <li key={s.id} className="flex items-center justify-between gap-2 text-xs">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <Avatar image={s.userImage} name={s.username} className="size-8 rounded-full text-[11px]" />
                    <div className="min-w-0">
                      <Link to={`/detail-pengguna/${s.userId}`} className="block truncate font-medium text-slate-900 hover:underline">
                        {s.username}
                      </Link>
                      <p className="truncate text-[11px] text-slate-400">
                        {s.trainingName}{s.hasProof ? " · Ada bukti" : ""}
                      </p>
                    </div>
                  </div>
                  <span
                    className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-medium ${
                      s.reviewStatus === "Approved"
                        ? "bg-emerald-50 text-emerald-700"
                        : s.reviewStatus === "NeedsRevision"
                          ? "bg-amber-50 text-amber-700"
                          : "bg-slate-100 text-slate-600"
                    }`}
                  >
                    {s.reviewStatus === "Approved" ? "Sesuai" : s.reviewStatus === "NeedsRevision" ? "Perbaikan" : "Dicek"}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="rounded-3xl bg-white p-6 shadow-sm">
          <h2 className="font-semibold">Materi Paling Sering Dikerjakan</h2>
          <p className="text-xs text-slate-400">Materi latihan dari jurnal Anda</p>

          {isPending ? (
            <div className="mt-4">{rowSkeleton}{rowSkeleton}{rowSkeleton}</div>
          ) : popular.length === 0 ? (
            <p className="mt-6 py-6 text-center text-sm text-slate-400">
              {isError ? "Data tidak dapat dimuat." : "Belum ada atlet yang menyelesaikan materi."}
            </p>
          ) : (
            <ul className="mt-4 flex flex-col gap-4">
              {popular.map((p) => (
                <li key={p.id} className="flex items-center gap-3">
                  <Avatar image={p.image} name={p.name} className="size-11 rounded-xl text-base" />
                  <div className="min-w-0 flex-1">
                    <Link to={`/detail-latihan/${p.id}`} className="block truncate text-sm font-medium hover:underline">
                      {p.name}
                    </Link>
                    <p className="truncate text-xs text-slate-400">
                      {p.estimated_minutes != null ? `Estimasi ~${p.estimated_minutes} menit` : "Materi kepelatihan"}
                    </p>
                  </div>
                  <span className="shrink-0 rounded-lg bg-teal-400 px-2.5 py-1.5 text-[11px] font-medium text-white">
                    {fmt(p.users)} atlet
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
