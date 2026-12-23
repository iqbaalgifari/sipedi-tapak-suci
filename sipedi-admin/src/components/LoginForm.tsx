import { useState } from "react"
import { Link, Navigate, useNavigate } from "react-router-dom"
import { useForm } from "react-hook-form"
import { Eye, EyeOff, Lock, Mail } from "lucide-react"
import { useTranslation } from "react-i18next"
import { GoogleLogin, GoogleOAuthProvider, type CredentialResponse } from "@react-oauth/google"
import { useAppDispatch, useAppSelector } from "@/hooks/useAppDispatch"
import { googleLogin, login } from "@/context/features/AuthSlice"
import Field from "@/components/ui/Field"
import { authMessages } from "@/utils/response"
import { setPendingLogin } from "@/utils/pendingLogin"
import bgImage from "@/assets/tapak suci.webp"

type CredentialsForm = { email: string; password: string }

const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined

export default function LoginForm() {
  const { t } = useTranslation()
  const tr = (m?: string) => (m ? t(m, { defaultValue: m }) : undefined)

  const dispatch = useAppDispatch()
  const navigate = useNavigate()
  const { user, isLoading, isError, message } = useAppSelector((state) => state.auth)

  const [showPassword, setShowPassword] = useState(false)
  const [googleError, setGoogleError] = useState("")
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<CredentialsForm>({ defaultValues: { email: "", password: "" } })

  if (user?.role === "Admin") return <Navigate to="/" replace />

  const errorText = isError ? (authMessages[message] ?? message) : googleError

  const onLogin = async (values: CredentialsForm) => {
    setGoogleError("")
    const result = await dispatch(login(values))
    if (login.fulfilled.match(result)) {
      setPendingLogin(values)
      navigate("/verifikasi-otp")
    }
  }

  const onGoogleSuccess = (response: CredentialResponse) => {
    setGoogleError("")
    if (!response.credential) {
      setGoogleError("Masuk dengan Google gagal. Silakan coba lagi.")
      return
    }
    dispatch(googleLogin(response.credential))
  }

  return (
    <div className="flex min-h-screen bg-white font-sans">
      <div className="relative hidden items-center bg-black lg:flex lg:w-3/5">
        <img src={bgImage} alt="Sipedi Tapak Suci" className="absolute inset-0 size-full object-cover" />
        <div className="absolute inset-0 bg-linear-to-b from-transparent via-black/50 to-black" />

        <div className="relative z-10 px-16 text-white drop-shadow-lg xl:px-28">
          <h1 className="text-5xl font-bold">Sipedi Tapak Suci</h1>
          <p className="mt-3 max-w-md text-lg">
            Platform kepelatihan pencak silat Tapak Suci terstruktur, terjadwal, dan terukur.
          </p>
        </div>
      </div>

      <div className="flex w-full items-center justify-center px-6 lg:w-2/5">
        <div className="w-full max-w-xs">
          <h2 className="text-2xl font-bold text-gray-800">Halo Pelatih!</h2>
          <p className="mb-8 mt-1 text-gray-600">Selamat datang kembali di panel pelatih.</p>

          <form onSubmit={handleSubmit(onLogin)} noValidate className="flex flex-col gap-4">
            <Field
              icon={<Mail size={18} />}
              type="email"
              placeholder="Alamat Email"
              aria-label="Alamat Email"
              autoComplete="email"
              error={tr(errors.email?.message)}
              {...register("email", {
                required: "Email wajib diisi",
                pattern: { value: /^\S+@\S+\.\S+$/, message: "Masukkan alamat email yang valid" },
              })}
            />

            <Field
              icon={<Lock size={18} />}
              type={showPassword ? "text" : "password"}
              placeholder="Kata Sandi"
              aria-label="Kata Sandi"
              autoComplete="current-password"
              error={tr(errors.password?.message)}
              {...register("password", { required: "Kata sandi wajib diisi" })}
              trailing={
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"}
                  className="text-gray-400 hover:text-gray-600"
                >
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              }
            />

            {errorText && (
              <p role="alert" className="text-center text-sm text-red-500">{errorText}</p>
            )}

            <button
              type="submit"
              disabled={isLoading}
              className="h-12 w-full rounded-full bg-blue-500 text-sm font-medium text-white transition hover:bg-blue-500/90 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isLoading ? "Mohon tunggu..." : "Masuk"}
            </button>

            {GOOGLE_CLIENT_ID && (
              <>
                <div className="flex items-center gap-3 text-xs uppercase text-gray-400">
                  <span className="h-px flex-1 bg-gray-200" />
                  atau
                  <span className="h-px flex-1 bg-gray-200" />
                </div>

                <GoogleOAuthProvider clientId={GOOGLE_CLIENT_ID}>
                  <div className={`flex justify-center ${isLoading ? "pointer-events-none opacity-60" : ""}`}>
                    <GoogleLogin
                      onSuccess={onGoogleSuccess}
                      onError={() => setGoogleError("Masuk dengan Google gagal. Silakan coba lagi.")}
                      text="continue_with"
                      shape="pill"
                      size="large"
                      theme="outline"
                      width="320"
                    />
                  </div>
                </GoogleOAuthProvider>
              </>
            )}

            <Link to="/lupa-kata-sandi" className="text-center text-sm text-gray-500 hover:text-blue-500">
              Lupa Kata Sandi?
            </Link>
          </form>
        </div>
      </div>
    </div>
  )
}
