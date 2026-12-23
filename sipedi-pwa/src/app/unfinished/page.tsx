"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Phone, ScreenLoader, StackHeader, useRequireAuth } from "@/components/chrome";
import { martialArtRepository } from "@/lib/repositories";
import { t } from "@/lib/strings";

export default function UnfinishedPage() {
  const ready = useRequireAuth();
  const router = useRouter();
  const [item, setItem] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      const response = await martialArtRepository.GetInProgressTraining();
      if (response?.status === 200) setItem(response.data);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (ready) load();
  }, [ready, load]);

  return (
    <Phone pad={false}>
      <StackHeader title={t("header.unfinished")} />
      {!ready || loading ? (
        <ScreenLoader />
      ) : !item ? (
        <div className="flex flex-col items-center gap-3 px-6 py-24 text-center">
          <p className="text-lg font-bold">{t("unfinished.empty_title")}</p>
          <p className="text-sm text-neutral-400">{t("unfinished.empty_message")}</p>
          <button onClick={() => router.replace("/home")} className="mt-2 rounded-full bg-white px-6 py-3 font-bold text-black">
            {t("unfinished.home")}
          </button>
        </div>
      ) : (
        <div className="p-3">
          <Link
            href={`/session?trainingId=${item.training_id}&status=continue`}
            className="flex items-center gap-3 rounded-2xl bg-neutral-900 p-3"
          >
            {item.training_image ? (
              <img src={item.training_image} alt="" className="h-20 w-20 rounded-xl object-cover" />
            ) : (
              <span className="h-20 w-20 rounded-xl bg-blue-600" />
            )}
            <span>
              <span className="block font-bold">{item.training_name}</span>
              <span className="text-sm text-neutral-400">
                {item.estimated_minutes != null ? `${item.estimated_minutes} ${t("exercise.mins")} • ` : ""}
                {item.exercises?.length ?? 0} {t("exercise.moves")}
              </span>
            </span>
          </Link>
        </div>
      )}
    </Phone>
  );
}
