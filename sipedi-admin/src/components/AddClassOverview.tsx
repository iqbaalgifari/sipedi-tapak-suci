import { Link, useNavigate } from "react-router-dom";
import { Controller, useForm } from "react-hook-form";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import Breadcrumb from "@/components/ui/Breadcrumb";
import FormField from "@/components/ui/FormField";
import ImagePicker from "@/components/ui/ImagePicker";
import { inputClass, primaryButton } from "@/components/ui/FormStyles";
import { invalidateCoaching } from "@/hooks/useCoaching";
import type { ApiError } from "@/repository/AuthRepository";
import { ClassRepository, type ClassType } from "@/repository/CoachingRepository";
import { validateImage } from "@/utils/imageFile";

type FormValues = {
  class_name: string;
  class_type: ClassType;
  image: File | null;
};

export default function AddClassOverview() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const {
    control,
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<FormValues>({
    defaultValues: { class_name: "", class_type: "Tanding", image: null },
  });

  const mutation = useMutation<{ data?: { id: string } }, ApiError, FormValues>({
    mutationFn: (v) =>
      ClassRepository.create({
        class_name: v.class_name.trim(),
        class_type: v.class_type,
        image: v.image,
      }),
    onSuccess: async (res) => {
      await invalidateCoaching(queryClient);
      const id = res?.data?.id;
      navigate(id ? `/detail-kelas/${id}` : "/daftar-kelas");
    },
  });

  return (
    <div className="flex flex-col gap-6">
      <section className="rounded-3xl bg-white p-6 shadow-sm sm:p-8">
        <Breadcrumb
          items={[
            { label: "Kelas", to: "/daftar-kelas" },
            { label: "Tambah Kelas" },
          ]}
        />
        <h1 className="mt-3 text-base font-semibold text-slate-900">Tambah Kelas Baru</h1>
        <p className="text-xs text-slate-400">
          Pilih tipe kelas (<span className="font-medium text-slate-600">Tanding</span> atau{" "}
          <span className="font-medium text-slate-600">Seni</span>), lalu atur golongan umur dan kelas berat badan di dalamnya.
        </p>
      </section>

      <form
        onSubmit={handleSubmit((v) => mutation.mutate(v))}
        noValidate
        className="rounded-3xl bg-white p-6 shadow-sm sm:p-8"
      >
        <div className="grid gap-6 sm:grid-cols-[16rem_minmax(0,1fr)]">
          <Controller
            control={control}
            name="image"
            rules={{ validate: (file) => validateImage(file, false) }}
            render={({ field, fieldState }) => (
              <ImagePicker
                optional
                value={field.value}
                onChange={field.onChange}
                error={fieldState.error?.message}
                className="h-48"
              />
            )}
          />

          <div className="flex max-w-lg flex-col gap-4">
            <FormField label="Nama Kelas" error={errors.class_name?.message}>
              <input
                type="text"
                placeholder="mis. Kelas Tanding Prestasi"
                aria-invalid={!!errors.class_name}
                className={inputClass(!!errors.class_name)}
                {...register("class_name", {
                  validate: (v) => v.trim() !== "" || "Nama kelas wajib diisi",
                })}
              />
            </FormField>

            <FormField label="Tipe Kelas">
              <select className={inputClass(false)} {...register("class_type")}>
                <option value="Tanding">Tanding</option>
                <option value="Seni">Seni</option>
              </select>
            </FormField>

            {mutation.error && (
              <p role="alert" className="text-sm text-red-500">
                {mutation.error.message}
              </p>
            )}

            <div className="mt-2 flex items-center gap-4">
              <button type="submit" disabled={mutation.isPending} className={primaryButton}>
                {mutation.isPending ? "Menyimpan..." : "Simpan Kelas"}
              </button>
              <Link to="/daftar-kelas" className="text-sm text-slate-500 hover:text-slate-800">
                Batal
              </Link>
            </div>
          </div>
        </div>
      </form>
    </div>
  );
}
