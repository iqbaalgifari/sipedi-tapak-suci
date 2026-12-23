import { useCallback, useState, type ReactNode } from "react"
import { Link, useNavigate } from "react-router-dom"
import {
  ArrowUpRight,
  ChevronDown,
  ChevronRight,
  Info,
  KeyRound,
  LogOut,
  Mail,
  Palette,
  ShieldCheck,
  UserRound,
  type LucideIcon,
} from "lucide-react"
import ChangePasswordForm from "@/components/ChangePasswordForm"
import ThemeCustomizer from "@/components/ThemeCustomizer"
import Avatar from "@/components/ui/Avatar"
import { logoutAdmin } from "@/context/features/AuthSlice"
import { useAdminTheme } from "@/context/ThemeContext"
import { useAppDispatch, useAppSelector } from "@/hooks/useAppDispatch"
import { useProfile } from "@/hooks/useProfile"
import { formatDate, timeAgo } from "@/utils/format"

const DEVELOPER_URL = "https://iqbalghifar.vercel.app/"

const rowClass =
  "flex w-full items-center gap-4 rounded-2xl px-4 py-4 text-left transition hover:bg-slate-50 disabled:opacity-60"

type RowBodyProps = {
  icon: LucideIcon
  title: string
  description: string
  trailing?: ReactNode
  danger?: boolean
}

function RowBody({ icon: Icon, title, description, trailing, danger = false }: RowBodyProps) {
  return (
    <>
      <span
        className={`flex size-10 shrink-0 items-center justify-center rounded-full ${
          danger ? "bg-red-50 text-red-500" : "bg-slate-100 text-slate-600"
        }`}
      >
        <Icon size={18} />
      </span>
      <span className="min-w-0 flex-1">
        <span className={`block text-sm font-medium ${danger ? "text-red-500" : "text-slate-900"}`}>{title}</span>
        <span className="block text-xs text-slate-400">{description}</span>
      </span>
      {trailing}
    </>
  )
}

const SettingsOverview = () => {
  const dispatch = useAppDispatch()
  const navigate = useNavigate()
  const { data: profile } = useProfile()
  const { theme, isCustom } = useAdminTheme()
  const tokenName = useAppSelector((state) => state.auth.user?.username)

  const [changingPassword, setChangingPassword] = useState(false)
  const [customizingTheme, setCustomizingTheme] = useState(false)
  const [signingOut, setSigningOut] = useState(false)

  const name = profile?.username ?? tokenName ?? "Pelatih"
  const role = profile?.role === "Admin" || !profile?.role ? "Pelatih / Administrator" : profile.role
  const changedAt = profile?.password_changed_at

  const signOut = useCallback(async () => {
    await dispatch(logoutAdmin())
    navigate("/masuk", { replace: true })
  }, [dispatch, navigate])

  const handleSignOut = async () => {
    setSigningOut(true)
    await signOut()
  }

  return (
    <div className="flex flex-col gap-6">
      <section className="admin-hero-card relative overflow-hidden rounded-3xl bg-linear-to-br from-neutral-800 to-black p-6 text-white sm:p-8">
        <div
          className="pointer-events-none absolute -right-16 top-1/2 size-72 -translate-y-1/2 rounded-full opacity-90"
          style={{
            background:
              "radial-gradient(circle at 30% 30%, color-mix(in srgb, var(--admin-hero-text) 20%, var(--admin-hero-from)), var(--admin-hero-to) 65%)",
          }}
        />

        <div className="relative flex flex-col gap-5 sm:flex-row sm:items-center">
          <Avatar
            image={profile?.image}
            name={name}
            className="size-24 rounded-3xl text-3xl ring-4 ring-white/10"
          />

          <div className="min-w-0 flex-1">
            <p className="text-sm text-white/70">Pengaturan</p>
            <h1 className="mt-1 break-words text-2xl font-bold sm:text-4xl">{name}</h1>
            <div className="mt-3 flex flex-wrap gap-2">
              <span className="rounded-full bg-white/10 px-3 py-1 text-xs">{role}</span>
              {profile?.email?.email && (
                <span className="break-all rounded-full bg-white/10 px-3 py-1 text-xs">{profile.email.email}</span>
              )}
            </div>
          </div>

          <Link
            to="/profil"
            className="admin-hero-cta self-start rounded-full px-5 py-2.5 text-xs font-medium transition sm:self-center"
          >
            Ubah profil
          </Link>
        </div>
      </section>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_20rem] xl:items-start">
        <section className="min-w-0 rounded-3xl bg-white p-2 shadow-sm sm:p-3">
          <ul className="divide-y divide-slate-100">
            <li>
              <Link to="/profil" className={rowClass}>
                <RowBody
                  icon={UserRound}
                  title="Informasi pribadi"
                  description="Nama dan foto profil"
                  trailing={<ChevronRight size={18} className="text-slate-300" />}
                />
              </Link>
            </li>

            <li>
              <Link to="/ubah-email" className={rowClass}>
                <RowBody
                  icon={Mail}
                  title="Ganti email"
                  description="Verifikasi alamat email baru dengan kode OTP"
                  trailing={<ChevronRight size={18} className="text-slate-300" />}
                />
              </Link>
            </li>

            <li>
              <button
                type="button"
                onClick={() => setCustomizingTheme((v) => !v)}
                aria-expanded={customizingTheme}
                className={rowClass}
              >
                <RowBody
                  icon={Palette}
                  title="Personalisasi warna & tema"
                  description={
                    isCustom
                      ? "Tema warna kustom aktif — atur warna teks, latar, navigasi & kartu"
                      : "Default Hitam Putih — ubah warna panel sesuai keinginan Anda"
                  }
                  trailing={
                    <span className="flex items-center gap-2.5">
                      <span className="hidden items-center -space-x-1 sm:flex">
                        {[theme.pageBg, theme.navActiveBg, theme.heroBgFrom, theme.accentColor].map((c, idx) => (
                          <span
                            key={idx}
                            className="size-3.5 rounded-full border border-slate-300"
                            style={{ backgroundColor: c }}
                          />
                        ))}
                      </span>
                      <ChevronDown
                        size={18}
                        className={`text-slate-300 transition-transform ${customizingTheme ? "rotate-180" : ""}`}
                      />
                    </span>
                  }
                />
              </button>

              {customizingTheme && (
                <div className="px-4 pb-6 pt-2 sm:pl-[4.5rem]">
                  <ThemeCustomizer onClose={() => setCustomizingTheme(false)} />
                </div>
              )}
            </li>

            <li>
              <button
                type="button"
                onClick={() => setChangingPassword((v) => !v)}
                aria-expanded={changingPassword}
                className={rowClass}
              >
                <RowBody
                  icon={KeyRound}
                  title="Ganti kata sandi"
                  description="Perbarui kata sandi yang Anda pakai untuk masuk"
                  trailing={
                    <ChevronDown
                      size={18}
                      className={`text-slate-300 transition-transform ${changingPassword ? "rotate-180" : ""}`}
                    />
                  }
                />
              </button>

              {changingPassword && (
                <div className="px-4 pb-6 pt-2 sm:pl-[4.5rem]">
                  <ChangePasswordForm onClose={() => setChangingPassword(false)} onChanged={signOut} />
                </div>
              )}
            </li>

            <li>
              <a href={DEVELOPER_URL} target="_blank" rel="noopener noreferrer" className={rowClass}>
                <RowBody
                  icon={Info}
                  title="Tentang pengembang"
                  description="Kenali lebih jauh pengembang di balik Sipedi Tapak Suci"
                  trailing={<ArrowUpRight size={18} className="text-slate-300" />}
                />
              </a>
            </li>

            <li>
              <button type="button" onClick={handleSignOut} disabled={signingOut} className={rowClass}>
                <RowBody
                  icon={LogOut}
                  title={signingOut ? "Sedang keluar..." : "Keluar"}
                  description="Akhiri sesi Anda di perangkat ini"
                  danger
                />
              </button>
            </li>
          </ul>
        </section>

        <section className="admin-hero-card rounded-3xl bg-linear-to-b from-neutral-800 to-black p-6 text-white">
          <span className="flex size-10 items-center justify-center rounded-full bg-white/15">
            <ShieldCheck size={18} />
          </span>
          <h2 className="mt-4 text-lg font-medium">Keamanan</h2>

          <dl className="mt-5 flex flex-col gap-4 text-sm">
            <div>
              <dt className="text-xs text-white/60">Kata sandi terakhir diperbarui</dt>
              <dd className="mt-1 font-medium">
                {changedAt ? `${formatDate(changedAt)} · ${timeAgo(changedAt)}` : "–"}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-white/60">Metode masuk</dt>
              <dd className="mt-1 font-medium">Kata sandi & kode email (OTP) atau Google</dd>
            </div>
          </dl>

          <p className="mt-6 text-xs text-white/50">
            Mengganti kata sandi akan mengeluarkan sesi aktif Anda dan meminta masuk ulang demi keamanan akun.
          </p>
        </section>
      </div>
    </div>
  )
}

export default SettingsOverview
