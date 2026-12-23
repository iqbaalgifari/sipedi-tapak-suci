"use client";

import { Suspense, useEffect, useState } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { AlertCircle, ArrowLeft } from "lucide-react";
import { Phone, ScreenLoader, showToast, useRequireAuth } from "@/components/chrome";
import { errorMessage, exerciseAmount, sortByName } from "@/lib/format";
import { martialArtRepository, publicRepository } from "@/lib/repositories";
import { t } from "@/lib/strings";

function TrainingDetail() {
  const ready = useRequireAuth();
  const router = useRouter();
  const params = useParams<{ id: string }>();
  const search = useSearchParams();
  const trainingId = params.id;
  const programId = search.get("programId");
  const scheduleId = search.get("scheduleId");
  const [exercises, setExercises] = useState<any[]>([]);
  const [name, setName] = useState("");
  const [image, setImage] = useState<string | null>(null);
  const [minutes, setMinutes] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [missing, setMissing] = useState(false);
  const [starting, setStarting] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    if (!ready) return;
    let active = true;
    const load = async () => {
      if (!trainingId) {
        setMissing(true);
        setLoading(false);
        return;
      }
      try {
        const detail = await publicRepository.GetTrainingDetailByTrainingId(trainingId);
        if (!active) return;
        if (detail?.status === 200 && detail.data) {
          setImage(detail.data.training_image || null);
          setName(detail.data.training_name || "");
          setMinutes(detail.data.estimated_minutes ?? null);
        }
        const response = await publicRepository.GetExercisesByTraining(trainingId);
        if (!active) return;
        setExercises(sortByName(response.data ?? []));
      } catch {
        if (active) setMissing(true);
      } finally {
        if (active) setLoading(false);
      }
    };
    load();
    return () => { active = false; };
  }, [ready, trainingId]);

  const start = async () => {
    setStarting(true);
    try {
      const response = await martialArtRepository.StartTraining(trainingId, {
        program_id: programId,
        program_schedule_id: scheduleId,
      });
      if (response.status === 201) router.replace(`/session?trainingId=${trainingId}&status=start`);
    } catch (error) {
      showToast("error", t("toast.error"), errorMessage(error, "Gagal memulai latihan."));
    } finally {
      setStarting(false);
    }
  };

  if (!ready || loading) {
    return <Phone pad={false}><ScreenLoader /></Phone>;
  }

  if (missing) {
    return (
      <Phone pad={false}>
        <div className="flex min-h-dvh flex-col items-center justify-center gap-3 px-6 text-center">
          <span className="flex h-16 w-16 items-center justify-center rounded-full bg-red-100 text-red-600"><AlertCircle /></span>
          <p className="text-xl font-bold">{t("deeplink.missing_title")}</p>
          <p className="text-sm text-neutral-400">{t("deeplink.missing_message")}</p>
          <button onClick={() => router.push("/home")} className="mt-2 rounded-full bg-white px-6 py-3 font-bold text-black">{t("deeplink.home")}</button>
        </div>
      </Phone>
    );
  }

  return (
    <Phone pad={false}>
      <div className={`fixed left-1/2 top-0 z-20 flex w-full max-w-[430px] -translate-x-1/2 items-center gap-4 px-4 py-4 ${scrolled ? "bg-black" : ""}`}>
        <button aria-label="Kembali" onClick={() => router.back()}><ArrowLeft /></button>
        {scrolled ? <p className="truncate text-xl font-extrabold">{name}</p> : null}
      </div>
      <div className="fixed bottom-0 left-1/2 z-20 w-full max-w-[430px] -translate-x-1/2 border-t border-neutral-900 bg-black p-[15px]">
        <button
          onClick={() => void start()}
          disabled={starting}
          className="h-[46px] w-full rounded-full bg-white text-[13px] font-bold text-black"
        >
          {starting ? "..." : t("exercise.start")}
        </button>
      </div>

      <div
        className="h-dvh overflow-y-auto pb-24"
        onScroll={(event) => setScrolled(event.currentTarget.scrollTop > 135)}
      >
        <div className="relative h-[220px] bg-neutral-900">
          {image ? <img src={image} alt="" className="h-full w-full object-cover" /> : null}
          <div className="absolute inset-0 bg-black/30" />
        </div>

        {/* relative + z-10 = perbaikan judul tertutup gambar */}
        <div className="relative z-10 -mt-6 rounded-t-[25px] bg-black px-[17px] pb-8 pt-6">
          <h1 className="text-[17px] font-extrabold">{name}</h1>

          <div className="-mx-1 mt-6 grid grid-cols-2 gap-2.5">
            <div className="rounded-[18px] bg-neutral-950 px-3 py-[18px] text-center">
              <p className="text-xs font-extrabold">{minutes != null ? `${minutes} ${t("exercise.mins")}` : "—"}</p>
              <p className="text-xs text-neutral-300">{t("exercise.duration")}</p>
            </div>
            <div className="rounded-[18px] bg-neutral-950 px-3 py-[18px] text-center">
              <p className="text-xs font-extrabold">{exercises.length}</p>
              <p className="text-xs text-neutral-300">{t("exercise.moves")}</p>
            </div>
          </div>

          <h2 className="mb-5 mt-5 text-[13px] font-bold">{t("exercise.list")}</h2>
          <div className="flex flex-col gap-[18px]">
            {exercises.map((item, index) => (
              <div
                key={item.id ?? index}
                className={`flex items-center gap-3 pb-[18px] ${index === exercises.length - 1 ? "" : "border-b-2 border-neutral-900"}`}
              >
                {item.exercise_image ? (
                  <img src={item.exercise_image} alt="" className="h-[82px] w-[82px] rounded-xl object-cover" />
                ) : null}
                <div>
                  <p className="text-[13px] font-bold">{item.exercise_name}</p>
                  <p className="text-xs text-neutral-300">{exerciseAmount(item)}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </Phone>
  );
}

export default function TrainingDetailPage() {
  return (
    <Suspense fallback={<div className="min-h-dvh bg-black" />}>
      <TrainingDetail />
    </Suspense>
  );
}
