import { useRef, useState, type ChangeEvent, type ReactNode } from "react"
import { useForm } from "react-hook-form"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import Avatar from "@/components/ui/Avatar"
import { useProfile } from "@/hooks/useProfile"
import { AuthRepository, type ApiError } from "@/repository/AuthRepository"
import { authMessages } from "@/utils/response"
import { Link } from "react-router-dom"
import { ArrowRight, Camera, Trash2 } from "lucide-react"

const authRepo = new AuthRepository()

const MAX_IMAGE_SIZE = 5 * 1024 * 1024
const ALLOWED_TYPES = ["image/jpeg", "image/png"]

type ProfileForm = { username: string }

const errorText = (error: ApiError | null) =>
  error ? (authMessages[error.message] ?? error.message) : ""

const inputClass = (hasError: boolean) =>
  `h-11 w-full rounded-xl border bg-white px-4 text-sm outline-none focus:ring-2 ${
    hasError
      ? "border-red-400 focus:border-red-400 focus:ring-red-100"
      : "border-slate-200 focus:border-brand focus:ring-brand/20"
  }`

function FormField({ label, error, children, className = "" }: {
  label: string
  error?: string
  children: ReactNode
  className?: string
}) {
  return (
    <label className={`flex flex-col gap-1.5 ${className}`}>
      <span className="text-xs font-medium text-slate-500">{label}</span>
      {children}
      {error && <span role="alert" className="text-xs text-red-500">{error}</span>}
    </label>
  )
}

export default function ProfileOverview() {
  const queryClient = useQueryClient()
  const { data: profile, isPending, error, refetch } = useProfile()
  const fileInput = useRef<HTMLInputElement>(null)
  const [fileError, setFileError] = useState("")

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isDirty },
  } = useForm<ProfileForm>({
    defaultValues: { username: "" },
    values: profile ? { username: profile.username } : undefined,
  })

  const refresh = () => queryClient.invalidateQueries({ queryKey: ["profile"] })

  const updateProfile = useMutation<unknown, ApiError, ProfileForm>({
    mutationFn: (values) => authRepo.UpdateProfile(values),
    onSuccess: refresh,
  })
  const uploadImage = useMutation<unknown, ApiError, File>({
    mutationFn: (file) => authRepo.UpdateProfileImage(file),
    onSuccess: refresh,
  })
  const removeImage = useMutation<unknown, ApiError, void>({
    mutationFn: () => authRepo.DeleteProfileImage(),
    onSuccess: refresh,
  })

  const photoBusy = uploadImage.isPending || removeImage.isPending
  const photoError = fileError || errorText(uploadImage.error) || errorText(removeImage.error)

  const onPickFile = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ""
    if (!file) return

    setFileError("")
    removeImage.reset()

    if (!ALLOWED_TYPES.includes(file.type)) {
      setFileError("Hanya gambar JPG dan PNG yang diperbolehkan.")
      return
    }
    if (file.size > MAX_IMAGE_SIZE) {
      setFileError("Ukuran gambar maksimal 5 MB.")
      return
    }
    uploadImage.mutate(file)
  }

  const onRemove = () => {
    if (!window.confirm("Hapus foto profil Anda?")) return
    setFileError("")
    uploadImage.reset()
    removeImage.mutate()
  }

  if (isPending) {
    return (
      <div className="grid animate-pulse gap-6 xl:grid-cols-[20rem_minmax(0,1fr)]">
        <div className="h-96 rounded-3xl bg-slate-200" />
        <div className="h-96 rounded-3xl bg-slate-200" />
      </div>
    )
  }

  if (error || !profile) {
    return (
      <div className="rounded-3xl bg-white p-8 shadow-sm">
        <p className="text-sm text-red-500">{errorText(error) || "Gagal memuat profil."}</p>
        <button
          type="button"
          onClick={() => refetch()}
          className="mt-4 rounded-full bg-black px-5 py-2 text-sm font-medium text-white hover:bg-neutral-800"
        >
          Coba lagi
        </button>
      </div>
    )
  }

  const formError = errorText(updateProfile.error)

  return (
    <div className="grid gap-6 xl:grid-cols-[20rem_minmax(0,1fr)] xl:items-start">
      <section className="admin-hero-card relative overflow-hidden rounded-3xl bg-linear-to-b from-neutral-800 to-black p-6 text-center text-white">
        <div
          className="pointer-events-none absolute -right-12 -top-12 size-44 rounded-full opacity-80"
          style={{
            background:
              "radial-gradient(circle at 30% 30%, color-mix(in srgb, var(--admin-hero-text) 20%, var(--admin-hero-from)), var(--admin-hero-to) 65%)",
          }}
        />

        <div className="relative flex flex-col items-center">
          <Avatar
            image={profile.image}
            name={profile.username}
            className="size-28 rounded-3xl text-4xl ring-4 ring-white/10"
          />

          <h1 className="mt-5 wrap-break-word text-xl font-bold">{profile.username}</h1>
          <span className="mt-2 rounded-full bg-white/10 px-3 py-1 text-xs">Pelatih / Admin</span>
          <p className="mt-3 break-all text-sm text-white/70">{profile.email?.email}</p>

          <input
            ref={fileInput}
            type="file"
            accept="image/jpeg,image/png"
            onChange={onPickFile}
            className="hidden"
          />

          <div className="mt-6 flex flex-wrap justify-center gap-2">
            <button
              type="button"
              onClick={() => fileInput.current?.click()}
              disabled={photoBusy}
              className="admin-hero-cta inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-medium transition disabled:opacity-60"
            >
              <Camera size={14} />
              {profile.image ? "Ganti foto" : "Unggah foto"}
            </button>

            {profile.image && (
              <button
                type="button"
                onClick={onRemove}
                disabled={photoBusy}
                className="inline-flex items-center gap-2 rounded-lg border border-white/25 px-4 py-2 text-xs font-medium text-white hover:bg-white/10 disabled:opacity-60"
              >
                <Trash2 size={14} />
                Hapus
              </button>
            )}
          </div>

          {photoBusy && <p className="mt-3 text-xs text-white/70">Memperbarui foto...</p>}
          {photoError && <p role="alert" className="mt-3 text-xs text-red-300">{photoError}</p>}
          <p className="mt-3 text-[11px] text-white/50">JPG atau PNG, maksimal 5 MB</p>
        </div>
      </section>

      <section className="min-w-0 rounded-3xl bg-white p-6 shadow-sm sm:p-8">
        <h2 className="font-semibold">Informasi Pribadi</h2>
        <p className="mt-1 text-xs text-slate-400">Perbarui detail akun pelatih Anda.</p>

        <form
          onSubmit={handleSubmit((values) => updateProfile.mutate(values))}
          noValidate
          className="mt-6 grid gap-5 sm:grid-cols-2"
        >
          <FormField label="Nama Lengkap / Pengguna" error={errors.username?.message} className="sm:col-span-2">
            <input
              type="text"
              autoComplete="username"
              aria-invalid={!!errors.username}
              className={inputClass(!!errors.username)}
              {...register("username", {
                validate: (value) => value.trim() !== "" || "Nama pengguna wajib diisi",
              })}
            />
          </FormField>

          <div className="flex flex-col gap-1.5 sm:col-span-2">
            <label htmlFor="profile-email" className="text-xs font-medium text-slate-500">Email</label>
            <input
              id="profile-email"
              type="email"
              value={profile.email?.email ?? ""}
              disabled
              readOnly
              className="h-11 w-full cursor-not-allowed rounded-xl border border-slate-200 bg-slate-50 px-4 text-sm text-slate-500 outline-none"
            />
            <Link
              to="/ubah-email"
              className="inline-flex items-center gap-1 self-end text-xs font-medium text-slate-600 transition hover:text-black"
            >
              Ganti email
              <ArrowRight size={14} />
            </Link>
          </div>

          <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
            <button
              type="submit"
              disabled={!isDirty || updateProfile.isPending}
              className="h-11 rounded-full bg-black px-6 text-sm font-medium text-white transition hover:bg-neutral-800 disabled:cursor-not-allowed disabled:opacity-40"
            >
              {updateProfile.isPending ? "Menyimpan..." : "Simpan perubahan"}
            </button>

            {isDirty && (
              <button
                type="button"
                onClick={() => {
                  reset()
                  updateProfile.reset()
                }}
                className="text-sm text-slate-500 hover:text-slate-800"
              >
                Batalkan
              </button>
            )}

            {formError && <p role="alert" className="text-sm text-red-500">{formError}</p>}
            {updateProfile.isSuccess && !isDirty && !formError && (
              <p role="status" className="text-sm text-teal-500">Profil berhasil diperbarui.</p>
            )}
          </div>
        </form>
      </section>
    </div>
  )
}
