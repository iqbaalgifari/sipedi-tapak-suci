import { useEffect, useState } from "react"
import { Link, useParams } from "react-router-dom"
import { useForm } from "react-hook-form"
import { useMutation } from "@tanstack/react-query"
import { AuthRepository, type ApiError } from "@/repository/AuthRepository"
import { authMessages } from "@/utils/response"

const authRepo = new AuthRepository()

type ResetValues = { newPassword: string; confirmPassword: string }

const inputClass = (hasError: boolean) =>
  `h-10 w-full rounded border px-3 text-sm outline-none focus:border-brand ${
    hasError ? "border-red-400" : "border-gray-300"
  }`

export default function ResetPassword() {
  const { token: tokenParam } = useParams()
  const [token] = useState(tokenParam ?? "")

  const {
    register,
    handleSubmit,
    getValues,
    formState: { errors },
  } = useForm<ResetValues>({ defaultValues: { newPassword: "", confirmPassword: "" } })

  const mutation = useMutation<unknown, ApiError, ResetValues>({
    mutationFn: ({ newPassword, confirmPassword }) =>
      authRepo.ResetPassword(token, newPassword, confirmPassword),
  })

  useEffect(() => {
    if (tokenParam) window.history.replaceState(window.history.state, "", "/atur-ulang-kata-sandi")
  }, [tokenParam])

  const errorText = mutation.error ? (authMessages[mutation.error.message] ?? mutation.error.message) : ""
  const linkProblem = mutation.error?.code?.startsWith("RESET_TOKEN") ?? false

  return (
    <main className="flex min-h-screen items-center justify-center bg-white px-6 font-sans">
      <div className="w-full max-w-sm">
        <h1 className="text-xl font-semibold text-gray-900">Atur ulang kata sandi</h1>

        {!token ? (
          <>
            <p className="mt-3 text-sm text-gray-600">
              Tautan ini tidak valid. Buka kembali tautan dari email Anda, atau minta tautan baru.
            </p>
            <Link to="/lupa-kata-sandi" className="mt-6 block text-sm text-brand hover:underline">
              Minta tautan baru
            </Link>
          </>
        ) : mutation.isSuccess ? (
          <>
            <p className="mt-3 text-sm text-gray-600">
              Kata sandi Anda telah diubah. Silakan masuk dengan kata sandi baru.
            </p>
            <Link to="/masuk" className="mt-6 block text-sm text-brand hover:underline">
              Ke halaman masuk
            </Link>
          </>
        ) : (
          <>
            <p className="mt-1 text-sm text-gray-500">Masukkan kata sandi baru Anda.</p>

            <form
              onSubmit={handleSubmit((values) => mutation.mutate(values))}
              noValidate
              className="mt-6 flex flex-col gap-3"
            >
              <div>
                <input
                  type="password"
                  placeholder="Kata sandi baru"
                  aria-label="Kata sandi baru"
                  autoComplete="new-password"
                  aria-invalid={!!errors.newPassword}
                  className={inputClass(!!errors.newPassword)}
                  {...register("newPassword", {
                    required: "Kata sandi wajib diisi",
                    minLength: { value: 8, message: "Kata sandi minimal 8 karakter" },
                  })}
                />
                {errors.newPassword?.message && (
                  <p role="alert" className="mt-1 text-xs text-red-500">{errors.newPassword.message}</p>
                )}
              </div>

              <div>
                <input
                  type="password"
                  placeholder="Konfirmasi kata sandi baru"
                  aria-label="Konfirmasi kata sandi baru"
                  autoComplete="new-password"
                  aria-invalid={!!errors.confirmPassword}
                  className={inputClass(!!errors.confirmPassword)}
                  {...register("confirmPassword", {
                    required: "Harap konfirmasi kata sandi Anda",
                    validate: (value) => value === getValues("newPassword") || "Kata sandi tidak cocok",
                  })}
                />
                {errors.confirmPassword?.message && (
                  <p role="alert" className="mt-1 text-xs text-red-500">{errors.confirmPassword.message}</p>
                )}
              </div>

              {errorText && <p role="alert" className="text-sm text-red-500">{errorText}</p>}

              {linkProblem && (
                <Link to="/lupa-kata-sandi" className="text-sm text-brand hover:underline">
                  Minta tautan baru
                </Link>
              )}

              <button
                type="submit"
                disabled={mutation.isPending}
                className="h-10 w-full rounded bg-brand text-sm font-medium text-white hover:bg-brand/90 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {mutation.isPending ? "Menyimpan..." : "Atur ulang kata sandi"}
              </button>
            </form>
          </>
        )}
      </div>
    </main>
  )
}
