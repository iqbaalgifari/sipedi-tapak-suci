import { Navigate, useNavigate } from "react-router-dom"
import { Controller, useForm } from "react-hook-form"
import { OTPInput, REGEXP_ONLY_DIGITS, type SlotProps } from "input-otp"
import { ArrowLeft } from "lucide-react"
import { useAppDispatch, useAppSelector } from "@/hooks/useAppDispatch"
import { useCountdown } from "@/hooks/useCountdown"
import { login, resetAuth, verifyOtp } from "@/context/features/AuthSlice"
import { authMessages } from "@/utils/response"
import { clearPendingLogin, getPendingLogin } from "@/utils/pendingLogin"

const OTP_LENGTH = 6
const RESEND_SECONDS = 60

function Slot({ char, isActive, hasFakeCaret, hasError }: SlotProps & { hasError: boolean }) {
  return (
    <div
      className={`relative flex size-10 items-center justify-center rounded-full border-2 text-lg font-semibold text-gray-800 transition sm:size-14 sm:text-xl ${
        hasError
          ? "border-red-400 bg-white"
          : isActive
            ? "border-brand bg-white"
            : "border-transparent bg-gray-200/70"
      }`}
    >
      {char}
      {hasFakeCaret && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <div className="h-6 w-px animate-pulse bg-gray-800" />
        </div>
      )}
    </div>
  )
}

export default function VerifyOtpForm() {
  const dispatch = useAppDispatch()
  const navigate = useNavigate()
  const { user, isLoading, isError, message } = useAppSelector((state) => state.auth)

  const { control, handleSubmit, reset } = useForm<{ otp: string }>({ defaultValues: { otp: "" } })
  const { left, restart } = useCountdown(RESEND_SECONDS)

  const pending = getPendingLogin()

  if (user?.role === "Admin") return <Navigate to="/" replace />
  if (!pending) return <Navigate to="/masuk" replace />

  const errorText = isError ? (authMessages[message] ?? message) : ""
  const canResend = left === 0 && !isLoading
  const timer = `${String(Math.floor(left / 60)).padStart(2, "0")}:${String(left % 60).padStart(2, "0")}`

  const onVerify = async ({ otp }: { otp: string }) => {
    const result = await dispatch(verifyOtp({ email: pending.email, otp }))
    if (verifyOtp.fulfilled.match(result)) clearPendingLogin()
  }

  const handleResend = async () => {
    reset()
    const result = await dispatch(login(pending))
    if (login.fulfilled.match(result)) restart()
  }

  const handleBack = () => {
    clearPendingLogin()
    dispatch(resetAuth())
    navigate("/masuk", { replace: true })
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-gray-50 px-6 font-sans">
      <form onSubmit={handleSubmit(onVerify)} noValidate className="flex w-full max-w-sm flex-col items-center text-center">
        <h1 className="text-2xl font-bold text-gray-900 sm:text-3xl">Periksa email Anda</h1>
        <p className="mt-3 text-sm text-gray-500">Masukkan kode verifikasi {OTP_LENGTH} digit yang kami kirim ke</p>
        <p className="mt-1 break-all text-sm font-semibold text-gray-900">{pending.email}</p>

        <Controller
          name="otp"
          control={control}
          rules={{ validate: (v) => v.length === OTP_LENGTH || `Masukkan kode ${OTP_LENGTH} digit` }}
          render={({ field, fieldState }) => (
            <div className="mt-8 flex flex-col items-center">
              <OTPInput
                {...field}
                maxLength={OTP_LENGTH}
                pattern={REGEXP_ONLY_DIGITS}
                inputMode="numeric"
                aria-label="Kode verifikasi"
                autoFocus
                containerClassName="flex items-center"
                render={({ slots }) => (
                  <div className="flex gap-1.5 sm:gap-3">
                    {slots.map((slot, i) => (
                      <Slot key={i} {...slot} hasError={!!fieldState.error} />
                    ))}
                  </div>
                )}
              />
              {fieldState.error?.message && (
                <p role="alert" className="mt-2 text-xs text-red-500">{fieldState.error.message}</p>
              )}
            </div>
          )}
        />

        {errorText && <p role="alert" className="mt-4 text-sm text-red-500">{errorText}</p>}

        <button
          type="submit"
          disabled={isLoading}
          className="mt-8 h-12 w-full rounded-full bg-brand text-sm font-medium text-white transition hover:bg-brand/90 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isLoading ? "Mohon tunggu..." : "Konfirmasi"}
        </button>

        <p className="mt-6 text-sm text-gray-500">
          Tidak menerima email?{" "}
          {canResend ? (
            <button type="button" onClick={handleResend} className="font-medium text-brand hover:underline">
              Kirim ulang
            </button>
          ) : (
            <span>Kirim ulang dalam {timer}</span>
          )}
        </p>

        <button
          type="button"
          onClick={handleBack}
          className="mt-4 inline-flex items-center gap-1 text-sm text-gray-500 hover:text-brand"
        >
          <ArrowLeft size={16} /> Kembali ke halaman masuk
        </button>
      </form>
    </div>
  )
}
