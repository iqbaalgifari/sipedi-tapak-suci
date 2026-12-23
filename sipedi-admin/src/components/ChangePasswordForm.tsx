import { useEffect, useState } from "react"
import { useForm } from "react-hook-form"
import { useMutation } from "@tanstack/react-query"
import { CheckCircle2, Eye, EyeOff } from "lucide-react"
import FormField from "@/components/ui/FormField"
import { inputClass } from "@/components/ui/FormStyles"
import { AuthRepository, type ApiError } from "@/repository/AuthRepository"
import { authMessages } from "@/utils/response"

const authRepo = new AuthRepository()

type Values = { oldPassword: string; newPassword: string; confirmPassword: string }

type ChangePasswordFormProps = { onClose: () => void; onChanged: () => void }

export default function ChangePasswordForm({ onClose, onChanged }: ChangePasswordFormProps) {
  const messageFor = (error: ApiError) =>
    error.message === "response.invalid_credentials"
      ? "Kata sandi saat ini salah."
      : (authMessages[error.message] ?? error.message)

  const [show, setShow] = useState(false)

  const {
    register,
    handleSubmit,
    getValues,
    formState: { errors },
  } = useForm<Values>({ defaultValues: { oldPassword: "", newPassword: "", confirmPassword: "" } })

  const mutation = useMutation<unknown, ApiError, Values>({
    mutationFn: (v) => authRepo.ChangePassword(v.oldPassword, v.newPassword),
  })

  useEffect(() => {
    if (!mutation.isSuccess) return
    const id = setTimeout(onChanged, 1500)
    return () => clearTimeout(id)
  }, [mutation.isSuccess, onChanged])

  if (mutation.isSuccess) {
    return (
      <div role="status" className="flex items-start gap-3 rounded-2xl bg-teal-50 p-4 text-sm text-teal-700">
        <CheckCircle2 size={18} className="mt-0.5 shrink-0" />
        <p>Kata sandi berhasil diubah. Anda akan keluar otomatis agar dapat masuk kembali dengan kata sandi baru...</p>
      </div>
    )
  }

  const type = show ? "text" : "password"

  return (
    <form onSubmit={handleSubmit((v) => mutation.mutate(v))} noValidate className="flex max-w-md flex-col gap-4">
      <FormField label="Kata sandi saat ini" error={errors.oldPassword?.message}>
        <input
          type={type}
          autoComplete="current-password"
          autoFocus
          aria-invalid={!!errors.oldPassword}
          className={inputClass(!!errors.oldPassword)}
          {...register("oldPassword", { required: "Masukkan kata sandi Anda saat ini" })}
        />
      </FormField>

      <FormField label="Kata sandi baru" error={errors.newPassword?.message} hint="Minimal 8 karakter">
        <input
          type={type}
          autoComplete="new-password"
          aria-invalid={!!errors.newPassword}
          className={inputClass(!!errors.newPassword)}
          {...register("newPassword", {
            required: "Masukkan kata sandi baru",
            minLength: { value: 8, message: "Kata sandi minimal 8 karakter" },
            validate: (value, formValues) =>
              value !== formValues.oldPassword || "Kata sandi baru harus berbeda dari yang sekarang",
          })}
        />
      </FormField>

      <FormField label="Konfirmasi kata sandi baru" error={errors.confirmPassword?.message}>
        <input
          type={type}
          autoComplete="new-password"
          aria-invalid={!!errors.confirmPassword}
          className={inputClass(!!errors.confirmPassword)}
          {...register("confirmPassword", {
            required: "Konfirmasi kata sandi baru Anda",
            validate: (value) => value === getValues("newPassword") || "Kata sandi tidak cocok",
          })}
        />
      </FormField>

      <button
        type="button"
        onClick={() => setShow((v) => !v)}
        className="inline-flex items-center gap-2 self-start text-xs text-slate-500 hover:text-slate-800"
      >
        {show ? <EyeOff size={14} /> : <Eye size={14} />}
        {show ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"}
      </button>

      {mutation.error && <p role="alert" className="text-sm text-red-500">{messageFor(mutation.error)}</p>}

      <div className="flex items-center gap-3">
        <button
          type="submit"
          disabled={mutation.isPending}
          className="h-11 rounded-full bg-black px-6 text-sm font-medium text-white transition hover:bg-neutral-800 disabled:cursor-not-allowed disabled:opacity-40"
        >
          {mutation.isPending ? "Menyimpan..." : "Ganti kata sandi"}
        </button>
        <button
          type="button"
          onClick={onClose}
          disabled={mutation.isPending}
          className="text-sm text-slate-500 hover:text-slate-800"
        >
          Batal
        </button>
      </div>
    </form>
  )
}
