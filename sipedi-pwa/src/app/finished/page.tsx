"use client";

import Link from "next/link";
import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { Phone, ScreenLoader, useRequireAuth } from "@/components/chrome";
import { publicRepository } from "@/lib/repositories";
import { t } from "@/lib/strings";

function Finished() {
  const ready = useRequireAuth();
  const router = useRouter();
  const params = useSearchParams();
  const trainingId = params.get("trainingId") ?? "";
  const [current, setCurrent] = useState<any>(null);
  const [others, setOthers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!ready) return;
    let active = true;
    const load = async () => {
      const [detailRes, listRes] = await Promise.allSettled([
        publicRepository.GetTrainingDetailByTrainingId(trainingId),
        publicRepository.GetAllTrainings(1, 8),
      ]);
      if (!active) return;
      if (detailRes.status === "fulfilled" && detailRes.value?.status === 200) setCurrent(detailRes.value.data);
      if (listRes.status === "fulfilled") {
        const all = listRes.value?.data ?? [];
        setOthers(all.filter((item: { id: string }) => String(item.id) !== String(trainingId)));
      }
      setLoading(false);
    };
    load();
    return () => { active = false; };
  }, [ready, trainingId]);

  if (!ready || loading) return <Phone pad={false}><ScreenLoader /></Phone>;

  return (
    <Phone pad={false}>
      <button aria-label="Kembali" onClick={() => router.replace("/home")} className="absolute left-4 top-4 z-30 rounded-full bg-white p-1 text-black">
        <ArrowLeft size={22} />
      </button>
      <div className="fixed bottom-5 left-1/2 z-20 w-full max-w-[430px] -translate-x-1/2 px-8">
        <button onClick={() => router.replace("/home")} className="w-full rounded-full bg-white py-4 text-lg font-bold text-black">
          {t("finished.home")}
        </button>
      </div>
      <div className="pb-28">
        {current ? (
          <div className="relative h-[300px] overflow-hidden rounded-br-[90px]">
            {current.training_image ? <img src={current.training_image} alt="" className="h-full w-full object-cover" /> : <div className="h-full bg-neutral-900" />}
            <div className="absolute inset-0 bg-black/60" />
            <div className="absolute inset-0 flex flex-col justify-center gap-3 px-5">
              <p className="text-2xl font-bold leading-tight">{t("finished.nice")}</p>
              <p className="font-medium">{current.training_name}</p>
            </div>
          </div>
        ) : null}
        <div className="mt-4 flex flex-col gap-5 px-5">
          <h2 className="text-2xl font-bold">{t("finished.more")}</h2>
          {others.map((item, index) => {
            const count = item.exercises?.length ?? item.exerciseCount ?? 0;
            return (
              <Link key={item.id ?? index} href={`/trainings/${item.id}`} className={`flex items-center gap-3 pb-5 ${index === others.length - 1 ? "" : "border-b-2 border-neutral-900"}`}>
                {item.training_image ? (
                  <img src={item.training_image} alt="" className="h-[82px] w-[82px] rounded-xl object-cover" />
                ) : (
                  <span className="h-[82px] w-[82px] rounded-xl bg-blue-600" />
                )}
                <span>
                  <span className="block font-bold">{item.training_name}</span>
                  <span className="text-neutral-300">
                    {item.estimated_minutes != null ? `${item.estimated_minutes} ${t("exercise.mins")} • ` : ""}
                    {count} {t("exercise.moves")}
                  </span>
                </span>
              </Link>
            );
          })}
        </div>
      </div>
    </Phone>
  );
}

export default function FinishedPage() {
  return (
    <Suspense fallback={<div className="min-h-dvh bg-black" />}>
      <Finished />
    </Suspense>
  );
}
