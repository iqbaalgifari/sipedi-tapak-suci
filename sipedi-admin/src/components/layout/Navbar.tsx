import { useEffect, useState } from "react"
import { Link } from "react-router-dom"
import { Menu } from "lucide-react"
import Avatar from "@/components/ui/Avatar"
import GlobalSearch from "@/components/ui/GlobalSearch"
import NotificationBell from "@/components/ui/NotificationBell"
import { useAppSelector } from "@/hooks/useAppDispatch"
import { useProfile } from "@/hooks/useProfile"

const formatNow = (d: Date) =>
  new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(d)

export default function Navbar({ onMenu }: { onMenu: () => void }) {
  const { data: profile } = useProfile()
  const tokenName = useAppSelector((state) => state.auth.user?.username)
  const name = profile?.username ?? tokenName ?? "Pelatih"

  const [now, setNow] = useState(() => new Date())

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 30_000)
    return () => clearInterval(id)
  }, [])

  return (
    <header className="admin-print-hide sticky top-0 z-200 flex items-center gap-3 py-4">
      <button
        type="button"
        onClick={onMenu}
        aria-label="Buka menu"
        className="admin-navbar-surface flex size-11 shrink-0 items-center justify-center rounded-xl shadow-sm lg:hidden"
      >
        <Menu size={20} />
      </button>

      <GlobalSearch />

      <div className="admin-navbar-surface hidden h-11 items-center rounded-xl px-4 text-sm font-medium shadow-sm md:flex">
        {formatNow(now)} WIB
      </div>

      <NotificationBell />

      <Link to="/profil" aria-label="Profil" title={name} className="shrink-0 rounded-xl transition hover:opacity-90">
        <Avatar image={profile?.image} name={name} />
      </Link>
    </header>
  )
}
