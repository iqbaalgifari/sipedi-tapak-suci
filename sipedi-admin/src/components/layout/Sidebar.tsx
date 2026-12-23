import { useState } from "react"
import { Link, useLocation, useNavigate } from "react-router-dom"
import {
  Award,
  BookOpenText,
  ChevronDown,
  ClipboardCheck,
  Dumbbell,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  Settings,
  User,
  Users,
  type LucideIcon,
} from "lucide-react"
import { useAppDispatch } from "@/hooks/useAppDispatch"
import { logoutAdmin } from "@/context/features/AuthSlice"
import logoImage from "@/assets/tapak-suci.png"

type NavItem = {
  to: string
  label: string
  icon: LucideIcon
  matchPrefixes: string[]
  exact?: boolean
}

const coachingNav: NavItem[] = [
  {
    to: "/daftar-kelas",
    label: "Kelas",
    icon: Award,
    matchPrefixes: ["/daftar-kelas", "/tambah-kelas", "/detail-kelas", "/golongan-umur", "/detail-golongan-umur"],
  },
  {
    to: "/jurnal-kepelatihan",
    label: "Jurnal Kepelatihan",
    icon: BookOpenText,
    matchPrefixes: [
      "/jurnal-kepelatihan",
      "/tambah-jurnal",
      "/detail-jurnal",
      "/daftar-program",
      "/tambah-program",
      "/detail-program",
    ],
  },
  {
    to: "/pemeriksaan-latihan",
    label: "Periksa Latihan",
    icon: ClipboardCheck,
    matchPrefixes: ["/pemeriksaan-latihan"],
  },
  {
    to: "/daftar-latihan",
    label: "Materi Latihan",
    icon: Dumbbell,
    matchPrefixes: ["/daftar-latihan", "/tambah-latihan", "/detail-latihan", "/gerakan", "/tambah-gerakan"],
  },
]

const settingsNav: NavItem[] = [
  { to: "/profil", label: "Profil", icon: User, matchPrefixes: ["/profil"] },
  { to: "/pengaturan", label: "Pengaturan", icon: Settings, matchPrefixes: ["/pengaturan", "/ubah-email"] },
]

function isRouteActive(pathname: string, prefixes: string[], exact = false) {
  if (exact) return pathname === "/"
  return prefixes.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`))
}

export default function Sidebar({ open, onClose }: { open: boolean; onClose: () => void }) {
  const dispatch = useAppDispatch()
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const [coachingOpen, setCoachingOpen] = useState(true)

  const handleLogout = async () => {
    await dispatch(logoutAdmin())
    navigate("/masuk", { replace: true })
  }

  const isDashboardActive = isRouteActive(pathname, ["/"], true)
  const isUsersActive = isRouteActive(pathname, ["/daftar-pengguna", "/tambah-pengguna", "/detail-pengguna"])
  const isCoachingActive = coachingNav.some((item) => isRouteActive(pathname, item.matchPrefixes))

  return (
    <>
      <div
        onClick={onClose}
        className={`fixed inset-0 z-30 bg-black/40 lg:hidden ${open ? "" : "hidden"}`}
      />

      <aside
        className={`admin-print-hide fixed left-0 top-0 z-40 h-screen w-64 p-4 transition-transform lg:sticky lg:z-auto lg:w-64 lg:shrink-0 lg:translate-x-0 ${
          open ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="admin-sidebar-surface flex h-full flex-col rounded-3xl px-4 py-6 shadow-sm">
          {/* Logo */}
          <div className="mb-8 flex items-center gap-2.5 px-3">
            <img src={logoImage} alt="Sipedi Tapak Suci" className="size-10 object-contain" />
            <div>
              <span className="block text-xl font-semibold leading-tight text-slate-900">Sipedi Tapak Suci</span>
              <span className="block text-[10px] font-medium uppercase tracking-wider text-slate-400">Panel Pelatih</span>
            </div>
          </div>

          <div className="flex flex-1 flex-col gap-6 overflow-y-auto">
            <div>
              <p className="mb-2 px-3 text-xs text-slate-400">Menu Utama</p>
              <nav className="flex flex-col gap-1">
                <Link
                  to="/"
                  onClick={onClose}
                  className={`flex items-center gap-3 rounded-full px-3 py-2.5 text-sm font-medium transition ${
                    isDashboardActive ? "admin-nav-item-active" : "admin-nav-item"
                  }`}
                >
                  <LayoutDashboard size={18} />
                  Dashboard
                </Link>

                {/* Kepelatihan (Collapsible Dropdown) */}
                <div>
                  <button
                    type="button"
                    onClick={() => setCoachingOpen((v) => !v)}
                    aria-expanded={coachingOpen}
                    className={`flex w-full items-center justify-between rounded-full px-3 py-2.5 text-sm font-medium transition ${
                      isCoachingActive && !coachingOpen
                        ? "admin-nav-item-active"
                        : isCoachingActive
                          ? "bg-slate-100 text-slate-900"
                          : "admin-nav-item"
                    }`}
                  >
                    <span className="flex items-center gap-3">
                      <GraduationCap size={18} />
                      Kepelatihan
                    </span>
                    <ChevronDown
                      size={16}
                      className={`transition-transform duration-200 ${coachingOpen ? "rotate-180" : ""}`}
                    />
                  </button>

                  {coachingOpen && (
                    <div className="mt-1 flex flex-col gap-1 pl-4">
                      {coachingNav.map(({ to, label, icon: Icon, matchPrefixes }) => {
                        const active = isRouteActive(pathname, matchPrefixes)
                        return (
                          <Link
                            key={to}
                            to={to}
                            onClick={onClose}
                            className={`flex items-center gap-3 rounded-full px-3 py-2 text-xs font-medium transition ${
                              active ? "admin-nav-item-active" : "admin-nav-item"
                            }`}
                          >
                            <Icon size={15} />
                            {label}
                          </Link>
                        )
                      })}
                    </div>
                  )}
                </div>

                <Link
                  to="/daftar-pengguna"
                  onClick={onClose}
                  className={`flex items-center gap-3 rounded-full px-3 py-2.5 text-sm font-medium transition ${
                    isUsersActive ? "admin-nav-item-active" : "admin-nav-item"
                  }`}
                >
                  <Users size={18} />
                  Pengguna
                </Link>
              </nav>
            </div>

            <div>
              <p className="mb-2 px-3 text-xs text-slate-400">Pengaturan</p>
              <nav className="flex flex-col gap-1">
                {settingsNav.map(({ to, label, icon: Icon, matchPrefixes }) => {
                  const active = isRouteActive(pathname, matchPrefixes)
                  return (
                    <Link
                      key={to}
                      to={to}
                      onClick={onClose}
                      className={`flex items-center gap-3 rounded-full px-3 py-2.5 text-sm font-medium transition ${
                        active ? "admin-nav-item-active" : "admin-nav-item"
                      }`}
                    >
                      <Icon size={18} />
                      {label}
                    </Link>
                  )
                })}
              </nav>
            </div>
          </div>

          <div className="mt-4 border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={handleLogout}
              className="flex w-full items-center gap-3 rounded-full px-3 py-2.5 text-sm font-medium text-slate-400 transition hover:bg-red-50 hover:text-red-500"
            >
              <LogOut size={18} />
              Keluar
            </button>
            <p className="mt-4 px-3 text-[10px] text-slate-400">© Sipedi Tapak Suci {new Date().getFullYear()}</p>
          </div>
        </div>
      </aside>
    </>
  )
}
