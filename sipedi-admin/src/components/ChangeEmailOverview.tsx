import { useState } from "react"
import { Link } from "react-router-dom"
import { useForm } from "react-hook-form"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { CheckCircle2 } from "lucide-react"
import Breadcrumb from "@/components/ui/Breadcrumb"
import FormField from "@/components/ui/FormField"
import { inputClass, primaryButton } from "@/components/ui/FormStyles"
import { useProfile } from "@/hooks/useProfile"
import { AuthRepository, type ApiError } from "@/repository/AuthRepository"
import { authMessages } from "@/utils/response"

const authRepo = new AuthRepository()
const EMAIL_RE = /^\S+@\S+\.\S+$/

type Step = "email" | "otp" | "done"

const errorText = (error: ApiError | null) =>
  error ? (authMessages[error.message] ?? error.message) : ""

export default function ChangeEmailOverview() {
  const queryClient = useQueryClient()
  const { data: profile, isPending } = useProfile()
  const currentEmail = profile?.email?.email ?? ""

  const [step, setStep] = useState<Step>("email")
  const [newEmail, setNewEmail] = useState("")

  const emailForm = useForm<{ email: string }>({ defaultValues: { email: "" } })
  const otpForm = useForm<{ otp: string }>({ defaultValues: { otp: "" } })

  const verifyCode = useMutation<unknown, ApiError, string>({
    mutationFn: (otp) => authRepo.VerifyChangeEmail(newEmail, otp),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["profile"] })
      setStep("done")
    },
  })

  const requestCode = useMutation<unknown, ApiError, string>({
    mutationFn: (email) => authRepo.RequestChangeEmail(email),
    onSuccess: (_data, email) => {
      setNewEmail(email)
      otpForm.reset()
      verifyCode.reset()
      setStep("otp")
    },
  })

  const backToEmail = () => {
    requestCode.reset()
    verifyCode.reset()
    setStep("email")
  }

  if (isPending) {
    return <div className="h-72 animate-pulse rounded-3xl bg-slate-200" />
  }

  const emailErrors = emailForm.formState.errors
  const otpErrors = otpForm.formState.errors

  return (
    <div className="flex flex-col gap-6">
      <section className="rounded-3xl bg-white p-6 shadow-sm sm:p-8">
        <Breadcrumb
          items={[
            { label: "Profil", to: "/profil" },
            { label: "Ganti email" },
          ]}
        />
        <h2 className="mt-3 text-base font-semibold text-slate-900">Ganti email</h2>
        <p className="text-xs text-slate-400">Kami akan mengirim kode verifikasi ke alamat email baru Anda.</p>
      </section>

      <section className="rounded-3xl bg-white p-6 shadow-sm sm:p-8">
        {step === "email" && (
          <form
            onSubmit={emailForm.handleSubmit((v) => requestCode.mutate(v.email.trim().toLowerCase()))}
            noValidate
            className="flex max-w-xl flex-col gap-5"
          >
            <FormField label="Email saat ini">
              <input
                type="email"
                value={currentEmail}
                disabled
                readOnly
                className="h-11 w-full cursor-not-allowed rounded-xl border border-slate-200 bg-slate-50 px-4 text-sm text-slate-500 outline-none"
              />
            </FormField>

            <FormField label="Email baru" error={emailErrors.email?.message}>
              <input
                type="email"
                autoComplete="email"
                aria-invalid={!!emailErrors.email}
                className={inputClass(!!emailErrors.email)}
                {...emailForm.register("email", {
                  setValueAs: (v: string) => v.trim(),
                  required: "Email baru wajib diisi",
                  pattern: { value: EMAIL_RE, message: "Masukkan alamat email yang valid" },
                  validate: (v) =>
                    v.toLowerCase() !== currentEmail.toLowerCase() || "Email ini sudah menjadi email Anda saat ini",
                })}
              />
            </FormField>

            {requestCode.error && (
              <p role="alert" className="text-sm text-red-500">{errorText(requestCode.error)}</p>
            )}

            <div className="flex items-center gap-4">
              <button type="submit" disabled={requestCode.isPending} className={primaryButton}>
                {requestCode.isPending ? "Mengirim..." : "Kirim kode"}
              </button>
              <Link to="/profil" className="text-sm text-slate-500 hover:text-slate-800">Batal</Link>
            </div>
          </form>
        )}

        {step === "otp" && (
          <form
            onSubmit={otpForm.handleSubmit((v) => verifyCode.mutate(v.otp))}
            noValidate
            className="flex max-w-xl flex-col gap-5"
          >
            <p className="text-sm text-slate-600">
              Masukkan kode 6 digit yang kami kirim ke{" "}
              <span className="font-semibold text-slate-900 break-all">{newEmail}</span>. Kode berlaku selama 3 menit.
            </p>

            <FormField label="Kode verifikasi" error={otpErrors.otp?.message}>
              <input
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                placeholder="000000"
                aria-invalid={!!otpErrors.otp}
                className={`${inputClass(!!otpErrors.otp)} text-center font-mono text-lg tracking-[0.5em]`}
                {...otpForm.register("otp", {
                  setValueAs: (v: string) => v.trim(),
                  validate: (v) => /^\d{6}$/.test(v) || "Masukkan kode 6 digit",
                })}
              />
            </FormField>

            {verifyCode.error && (
              <p role="alert" className="text-sm text-red-500">{errorText(verifyCode.error)}</p>
            )}
            {requestCode.error && (
              <p role="alert" className="text-sm text-red-500">{errorText(requestCode.error)}</p>
            )}
            {requestCode.isSuccess && !requestCode.error && (
              <p role="status" className="text-sm text-teal-500">Kode baru telah dikirim.</p>
            )}

            <div className="flex flex-wrap items-center gap-4">
              <button type="submit" disabled={verifyCode.isPending} className={primaryButton}>
                {verifyCode.isPending ? "Memverifikasi..." : "Verifikasi dan ganti email"}
              </button>
              <button
                type="button"
                onClick={() => requestCode.mutate(newEmail)}
                disabled={requestCode.isPending || verifyCode.isPending}
                className="text-sm text-slate-500 hover:text-slate-800 disabled:opacity-40"
              >
                {requestCode.isPending ? "Mengirim..." : "Kirim ulang kode"}
              </button>
              <button
                type="button"
                onClick={backToEmail}
                disabled={verifyCode.isPending}
                className="text-sm text-slate-500 hover:text-slate-800 disabled:opacity-40"
              >
                Gunakan email lain
              </button>
            </div>
          </form>
        )}

        {step === "done" && (
          <div className="flex max-w-xl flex-col items-start gap-4">
            <span className="flex size-12 items-center justify-center rounded-full bg-teal-50 text-teal-500">
              <CheckCircle2 size={24} />
            </span>
            <div>
              <h3 className="text-base font-semibold text-slate-900">Email diganti</h3>
              <p className="mt-1 break-all text-sm text-slate-500">
                Email akun Anda sekarang <span className="font-medium text-slate-900">{newEmail}</span>. Gunakan email ini saat masuk berikutnya.
              </p>
            </div>
            <Link to="/profil" className={primaryButton}>Kembali ke profil</Link>
          </div>
        )}
      </section>
    </div>
  )
}
