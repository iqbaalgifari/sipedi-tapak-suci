import { useEffect } from "react"
import { Navigate, Outlet } from "react-router-dom"
import { useAppDispatch, useAppSelector } from "@/hooks/useAppDispatch"
import { checkToken } from "@/context/features/AuthSlice"

export default function ProtectedRoute() {
  const dispatch = useAppDispatch()
  const { user, isInitialized } = useAppSelector((state) => state.auth)

  useEffect(() => {
    if (!isInitialized) dispatch(checkToken())
  }, [dispatch, isInitialized])

  if (!isInitialized) return <div className="p-8 text-sm text-slate-500">Memuat...</div>
  if (!user || user.role !== "Admin") return <Navigate to="/masuk" replace />

  return <Outlet />
}
