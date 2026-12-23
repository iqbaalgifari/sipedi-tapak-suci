import { Link } from "react-router-dom"
import { useForm } from "react-hook-form"
import { useMutation } from "@tanstack/react-query"
import { AuthRepository, type ApiError } from "@/repository/AuthRepository"
import { authMessages } from "@/utils/response"

const authRepo = new AuthRepository()

export default function ForgotPassword() {
  const {
    register,
    handleSubmit,
    getValues,
    formState: { errors },
  } = useForm<{ email: string }>({ defaultValues: { email: "" } })

  const mutation = useMutation<unknown, ApiError, string>({
    mutationFn: (email) => authRepo.ForgotPassword(email),
  })

  const errorText = mutation.error ? (authMessages[mutation.error.message] ?? mutation.error.message) : ""

  return (
    <main className="flex min-h-screen items-center justify-center bg-white px-6 font-sans">
      <div className="w-full max-w-sm">
        <h1 className="text-xl font-semibold text-gray-900">Lupa kata sandi</h1>

        {mutation.isSuccess ? (
          <p className="mt-3 text-sm text-gray-600">
            Jika {getValues("email")} terdaftar, tautan atur ulang telah dikirim. Tautan berlaku selama 15 menit.
          </p>
        ) : (
          <>
            <p className="mt-1 text-sm text-gray-500">Masukkan email Anda dan kami akan mengirimkan tautan atur ulang.</p>

            <form
              onSubmit={handleSubmit(({ email }) => mutation.mutate(email))}
              noValidate
              className="mt-6 flex flex-col gap-3"
            >
              <div>
                <input
                  type="email"
                  placeholder="Email"
                  aria-label="Email"
                  autoComplete="email"
                  aria-invalid={!!errors.email}
                  className={`h-10 w-full rounded border px-3 text-sm outline-none focus:border-brand ${
                    errors.email ? "border-red-400" : "border-gray-300"
                  }`}
                  {...register("email", {
                    required: "Email wajib diisi",
                    pattern: { value: /^\S+@\S+\.\S+$/, message: "Masukkan alamat email yang valid" },
                  })}
                />
                {errors.email?.message && (
                  <p role="alert" className="mt-1 text-xs text-red-500">{errors.email.message}</p>
                )}
              </div>

              {errorText && <p role="alert" className="text-sm text-red-500">{errorText}</p>}

              <button
                type="submit"
                disabled={mutation.isPending}
                className="h-10 w-full rounded bg-brand text-sm font-medium text-white hover:bg-brand/90 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {mutation.isPending ? "Mengirim..." : "Kirim tautan atur ulang"}
              </button>
            </form>
          </>
        )}

        <Link to="/masuk" className="mt-6 block text-sm text-gray-500 hover:text-brand">
          Kembali ke halaman masuk
        </Link>
      </div>
    </main>
  )
}
