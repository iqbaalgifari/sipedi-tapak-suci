import { useState } from "react"
import { Outlet } from "react-router-dom"
import Sidebar from "@/components/layout/Sidebar"
import Navbar from "@/components/layout/Navbar"

export default function DashboardLayout() {
  const [menuOpen, setMenuOpen] = useState(false)

  return (
    <div className="admin-theme-scope min-h-screen bg-page font-sans text-slate-800 lg:flex">
      <Sidebar open={menuOpen} onClose={() => setMenuOpen(false)} />

      <div className="min-w-0 flex-1 px-4 pb-8 lg:pl-2 lg:pr-6">
        <Navbar onMenu={() => setMenuOpen(true)} />
        <main>
          <Outlet />
        </main>
      </div>
    </div>
  )
}