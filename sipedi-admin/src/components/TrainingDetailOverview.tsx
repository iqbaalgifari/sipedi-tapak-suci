import { Link, useParams } from "react-router-dom";
import { Dumbbell, Plus } from "lucide-react";
import Breadcrumb from "@/components/ui/Breadcrumb";
import DetailHero from "@/components/ui/DetailHero";
import EmptyCard from "@/components/ui/EmptyCard";
import ExerciseCard from "@/components/ui/ExerciseCard";
import { DetailError, DetailSkeleton } from "@/components/ui/PageState";
import { primaryButton } from "@/components/ui/FormStyles";
import { useTrainingDetail } from "@/hooks/useCoaching";
import { trainingDeeplink } from "@/utils/deeplink";
import { formatMinutes } from "@/utils/format";

const TrainingDetailOverview = () => {
  const { trainingId = "" } = useParams();
  const { data: training, isPending, isError, error, refetch } = useTrainingDetail(trainingId);

  if (isPending) return <DetailSkeleton />;
  if (isError || !training) {
    return (
      <DetailError
        error={error}
        notFound="Latihan tidak ditemukan."
        backTo="/daftar-latihan"
        backLabel="Kembali ke daftar latihan"
        onRetry={refetch}
      />
    );
  }

  const exercises = training.exercises ?? [];
  const addTo = `/tambah-gerakan?trainingId=${training.id}`;
  const estimated = training.estimated_minutes != null ? Number(training.estimated_minutes) : null;
  const stats = [
    ...(estimated !== null ? [`~${formatMinutes(estimated)} untuk selesai`] : []),
    `${exercises.length} gerakan`,
  ];

  return (
    <div className="flex flex-col gap-6">
      <Breadcrumb
        items={[
          { label: "Latihan", to: "/daftar-latihan" },
          { label: training.training_name },
        ]}
      />

      <DetailHero
        image={training.training_image}
        eyebrow="Materi Latihan"
        title={training.training_name}
        description={training.training_description}
        stats={stats}
        shareUrl={trainingDeeplink(training.id)}
        shareLabel={`Salin tautan ${training.training_name}`}
      />

      <section className="flex flex-col gap-4 rounded-3xl bg-white p-6 shadow-sm sm:flex-row sm:items-center sm:justify-between sm:p-8">
        <div>
          <h2 className="text-base font-semibold text-slate-900">Daftar Gerakan</h2>
          <p className="text-xs text-slate-400">Urutan gerakan yang dilakukan pengguna saat menjalankan latihan ini.</p>
        </div>
        <Link to={addTo} className={primaryButton}>
          <Plus size={16} />
          Tambah Gerakan
        </Link>
      </section>

      {exercises.length === 0 ? (
        <EmptyCard
          icon={<Dumbbell size={32} />}
          title="Belum ada gerakan."
          hint="Tambahkan gerakan pertama, lengkap dengan target dan gambar/video panduan."
          action={
            <Link to={addTo} className={primaryButton}>
              <Plus size={16} />
              Tambah Gerakan
            </Link>
          }
        />
      ) : (
        <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
          {exercises.map((e, idx) => (
            <ExerciseCard key={e.id} exercise={e} index={idx + 1} />
          ))}
        </div>
      )}
    </div>
  );
};

export default TrainingDetailOverview;
