import { StrictMode } from "react"
import { createRoot } from "react-dom/client"
import { Provider } from "react-redux"
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom"
import { QueryClientProvider } from "@tanstack/react-query"
import { queryClient } from "@/api/queryClient"
import { store } from "@/context/store"
import { AdminThemeProvider } from "@/context/ThemeContext"
import "@/api/setupApi"
import "@/i18n"
import ProtectedRoute from "@/routes/ProtectedRoutes"
import "@fontsource/poppins/400.css"
import "@fontsource/poppins/500.css"
import "@fontsource/poppins/600.css"
import "@fontsource/poppins/700.css"
import "./index.css"
import Login from "@/pages/Login"
import VerifyOtp from "@/pages/VerifyOtp"
import ForgotPassword from "@/pages/ForgotPassword"
import ResetPassword from "@/pages/ResetPassword"
import DashboardLayout from "@/components/layout/DahboardLayout"
import Dashboard from "@/pages/Dahboard"
import Profile from "@/pages/Profile"
import Settings from "@/pages/Settings"
import ChangeEmail from "@/pages/ChangeEmail"
import Users from "@/pages/Users"
import AddUser from "@/pages/AddUser"
import UserDetail from "@/pages/UserDetail"
import Classes from "@/pages/Classes"
import AddClass from "@/pages/AddClass"
import ClassDetail from "@/pages/ClassDetail"
import Categories from "@/pages/Categories"
import CategoryDetail from "@/pages/CategoryDetail"
import Programs from "@/pages/Programs"
import AddProgram from "@/pages/AddProgram"
import ProgramDetail from "@/pages/ProgramDetail"
import JournalReviews from "@/pages/JournalReviews"
import Trainings from "@/pages/Trainings"
import AddTraining from "@/pages/AddTraining"
import TrainingDetail from "@/pages/TrainingDetail"
import Exercises from "@/pages/Exercises"
import AddExercise from "@/pages/AddExercise"

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <Provider store={store}>
      <QueryClientProvider client={queryClient}>
        <AdminThemeProvider>
          <BrowserRouter>
          <Routes>
            <Route path="/masuk" element={<Login />} />
            <Route path="/login" element={<Navigate to="/masuk" replace />} />
            <Route path="/verifikasi-otp" element={<VerifyOtp />} />
            <Route path="/lupa-kata-sandi" element={<ForgotPassword />} />
            <Route path="/atur-ulang-kata-sandi/:token?" element={<ResetPassword />} />
            <Route path="/reset-password/:token?" element={<ResetPassword />} />

            <Route element={<ProtectedRoute />}>
              <Route element={<DashboardLayout />}>
                <Route index element={<Dashboard />} />

                {/* Kepelatihan - Kelas & Golongan Umur */}
                <Route path="daftar-kelas" element={<Classes />} />
                <Route path="tambah-kelas" element={<AddClass />} />
                <Route path="detail-kelas/:classId" element={<ClassDetail />} />
                <Route path="golongan-umur" element={<Categories />} />
                <Route path="detail-golongan-umur/:ageGroupId" element={<CategoryDetail />} />

                {/* Kepelatihan - Jurnal Kepelatihan & Pemeriksaan Latihan */}
                <Route path="jurnal-kepelatihan" element={<Programs />} />
                <Route path="tambah-jurnal" element={<AddProgram />} />
                <Route path="detail-jurnal/:programId" element={<ProgramDetail />} />
                <Route path="pemeriksaan-latihan" element={<JournalReviews />} />
                <Route path="daftar-program" element={<Navigate to="/jurnal-kepelatihan" replace />} />
                <Route path="tambah-program" element={<Navigate to="/tambah-jurnal" replace />} />
                <Route path="detail-program/:programId" element={<ProgramDetail />} />

                {/* Kepelatihan - Latihan & Gerakan */}
                <Route path="daftar-latihan" element={<Trainings />} />
                <Route path="tambah-latihan" element={<AddTraining />} />
                <Route path="detail-latihan/:trainingId" element={<TrainingDetail />} />
                <Route path="gerakan" element={<Exercises />} />
                <Route path="tambah-gerakan" element={<AddExercise />} />

                {/* Pengguna */}
                <Route path="daftar-pengguna" element={<Users />} />
                <Route path="tambah-pengguna" element={<AddUser />} />
                <Route path="detail-pengguna/:userId" element={<UserDetail />} />

                {/* Profil & Pengaturan */}
                <Route path="profil" element={<Profile />} />
                <Route path="pengaturan" element={<Settings />} />
                <Route path="ubah-email" element={<ChangeEmail />} />

                {/* Fallback */}
                <Route path="*" element={<Navigate to="/" replace />} />
              </Route>
            </Route>
          </Routes>
          </BrowserRouter>
        </AdminThemeProvider>
      </QueryClientProvider>
    </Provider>
  </StrictMode>
)
