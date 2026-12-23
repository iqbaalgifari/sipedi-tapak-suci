import { Link, useNavigate } from "react-router-dom";
import { useFieldArray, useForm } from "react-hook-form";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Plus, Trash2 } from "lucide-react";
import Breadcrumb from "@/components/ui/Breadcrumb";
import FormField from "@/components/ui/FormField";
import { inputClass, primaryButton, secondaryButton } from "@/components/ui/FormStyles";
import { invalidateCoaching } from "@/hooks/useCoaching";
import type { ApiError } from "@/repository/AuthRepository";
import { DashboardRepository } from "@/repository/DashboardRepository";

const MAX_ROWS = 10;

type Row = { name: string; email: string };
type FormValues = { rows: Row[] };

const emptyRow = (): Row => ({ name: "", email: "" });

export default function AddUserOverview() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const {
    control,
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<FormValues>({ defaultValues: { rows: [emptyRow()] } });

  const { fields, append, remove } = useFieldArray({ control, name: "rows" });

  const mutation = useMutation<unknown, ApiError, Row[]>({
    mutationFn: (rows) =>
      DashboardRepository.createUsers(
        rows.map((r) => ({ name: r.name.trim(), email: r.email.trim().toLowerCase() }))
      ),
    onSuccess: async () => {
      await invalidateCoaching(queryClient);
      navigate("/daftar-pengguna");
    },
  });

  return (
    <div className="flex flex-col gap-6">
      <section className="rounded-3xl bg-white p-6 shadow-sm sm:p-8">
        <Breadcrumb
          items={[
            { label: "Pengguna", to: "/daftar-pengguna" },
            { label: "Tambah Pengguna" },
          ]}
        />
        <h1 className="mt-3 text-base font-semibold text-slate-900">Tambah Pengguna Baru</h1>
        <p className="text-xs text-slate-400">
          Atlet kini dapat langsung mendaftar sendiri menggunakan Google di aplikasi atau PWA. Formulir ini bersifat opsional jika pelatih ingin mendaftarkan akun lebih dulu (maksimal {MAX_ROWS} sekaligus).
        </p>
      </section>

      <form onSubmit={handleSubmit((v) => mutation.mutate(v.rows))} noValidate className="flex flex-col gap-4">
        {fields.map((field, index) => {
          const rowErrors = errors.rows?.[index];
          return (
            <section key={field.id} className="rounded-3xl bg-white p-6 shadow-sm sm:p-8">
              <div className="mb-4 flex items-center justify-between">
                <p className="text-sm font-semibold text-slate-900">Pengguna #{index + 1}</p>
                {fields.length > 1 && (
                  <button
                    type="button"
                    onClick={() => remove(index)}
                    aria-label={`Hapus baris ${index + 1}`}
                    className="flex size-9 items-center justify-center rounded-full text-slate-400 transition hover:bg-red-50 hover:text-red-500"
                  >
                    <Trash2 size={16} />
                  </button>
                )}
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <FormField label="Nama Lengkap" error={rowErrors?.name?.message}>
                  <input
                    type="text"
                    placeholder="mis. Ahmad Fauzi"
                    aria-invalid={!!rowErrors?.name}
                    className={inputClass(!!rowErrors?.name)}
                    {...register(`rows.${index}.name`, {
                      validate: (v) => v.trim() !== "" || "Nama wajib diisi",
                    })}
                  />
                </FormField>

                <FormField label="Email Akun Google" error={rowErrors?.email?.message}>
                  <input
                    type="email"
                    placeholder="mis. ahmad@gmail.com"
                    aria-invalid={!!rowErrors?.email}
                    className={inputClass(!!rowErrors?.email)}
                    {...register(`rows.${index}.email`, {
                      required: "Email wajib diisi",
                      pattern: { value: /^\S+@\S+\.\S+$/, message: "Format email tidak valid" },
                      validate: (value, all) => {
                        const key = value.trim().toLowerCase();
                        return (
                          all.rows.filter((r) => r.email.trim().toLowerCase() === key).length === 1 ||
                          "Email duplikat dengan baris lain"
                        );
                      },
                    })}
                  />
                </FormField>
              </div>
            </section>
          );
        })}

        <section className="flex flex-wrap items-center gap-3 rounded-3xl bg-white px-6 py-4 shadow-sm">
          <button
            type="button"
            onClick={() => append(emptyRow())}
            disabled={fields.length >= MAX_ROWS || mutation.isPending}
            className={secondaryButton}
          >
            <Plus size={16} />
            Tambah baris lain
          </button>

          <div className="ml-auto flex items-center gap-4">
            <Link to="/daftar-pengguna" className="text-sm text-slate-500 hover:text-slate-800">
              Batal
            </Link>
            <button type="submit" disabled={mutation.isPending} className={primaryButton}>
              {mutation.isPending
                ? "Menyimpan..."
                : fields.length > 1
                  ? `Daftarkan ${fields.length} Pengguna`
                  : "Daftarkan Pengguna"}
            </button>
          </div>

          {mutation.error && <p role="alert" className="w-full text-sm text-red-500">{mutation.error.message}</p>}
        </section>
      </form>
    </div>
  );
}
