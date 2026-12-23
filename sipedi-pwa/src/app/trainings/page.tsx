"use client";

import Link from "next/link";
import { Suspense, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, Search } from "lucide-react";
import { Phone, ScreenLoader, useRequireAuth } from "@/components/chrome";
import { publicRepository } from "@/lib/repositories";
import { t } from "@/lib/strings";

function Catalog() {
  const ready = useRequireAuth();
  const router = useRouter();
  const params = useSearchParams();
  const query = params.get("q") ?? "";
  const [limit, setLimit] = useState(12);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [items, setItems] = useState<any[]>([]);
  const sentinel = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!ready) return;
    let active = true;
    const run = async () => {
      if (limit === 12) setLoading(true);
      else setLoadingMore(true);
      try {
        const response = await publicRepository.SearchTrainings(limit, query || undefined);
        if (active && response.status === 200) setItems(response.data ?? []);
      } finally {
        if (active) {
          setLoading(false);
          setLoadingMore(false);
        }
      }
    };
    run();
    return () => { active = false; };
  }, [ready, limit, query]);

  useEffect(() => { setLimit(12); }, [query]);

  useEffect(() => {
    const node = sentinel.current;
    if (!node) return;
    const observer = new IntersectionObserver((entries) => {
      if (entries[0]?.isIntersecting && !loading && !loadingMore && items.length === limit) setLimit((value) => value + 10);
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, [loading, loadingMore, items.length, limit]);

  return (
    <Phone pad={false}>
      <div className="sticky top-0 z-20 flex items-center gap-3 bg-black px-4 py-4">
        <button aria-label="Kembali" onClick={() => router.back()}><ArrowLeft size={22} /></button>
        <Link href={`/search?q=${encodeURIComponent(query)}`} className="flex flex-1 items-center gap-2 rounded-lg border border-white px-3 py-2 text-neutral-300">
          <Search size={16} />
          <span className={query ? "text-white" : ""}>{query || t("home.search_trainings")}</span>
        </Link>
      </div>
      {!ready || loading ? (
        <ScreenLoader />
      ) : items.length === 0 ? (
        <div className="px-6 py-24 text-center">
          <p className="text-lg font-bold">{t("search.empty_title")}</p>
          <p className="mt-2 text-sm text-neutral-400">{t("search.empty_message")}</p>
        </div>
      ) : (
        <div className="flex flex-col gap-3.5 bg-neutral-950 px-3 pb-8 pt-2">
          {items.map((item) => {
            const count = item.exercises?.length ?? item.exerciseCount ?? 0;
            return (
              <Link key={item.id} href={`/trainings/${item.id}`} className="flex items-center gap-3 rounded-2xl bg-black p-3">
                {item.training_image ? (
                  <img src={item.training_image} alt="" className="h-[76px] w-[76px] rounded-xl object-cover" />
                ) : (
                  <span className="h-[76px] w-[76px] rounded-xl bg-blue-600" />
                )}
                <span className="min-w-0">
                  <span className="block truncate font-bold">{item.training_name}</span>
                  <span className="text-sm text-neutral-400">
                    {item.estimated_minutes != null ? `${item.estimated_minutes} ${t("exercise.mins")} • ` : ""}
                    {count} {t("exercise.moves")}
                  </span>
                </span>
              </Link>
            );
          })}
          <div ref={sentinel} className="h-4" />
          {loadingMore ? <div className="mx-auto h-8 w-8 animate-spin rounded-full border-2 border-white/20 border-t-white" /> : null}
        </div>
      )}
    </Phone>
  );
}

export default function TrainingsPage() {
  return (
    <Suspense fallback={<div className="min-h-dvh bg-black" />}>
      <Catalog />
    </Suspense>
  );
}
