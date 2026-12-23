"use client";

import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, Search, X } from "lucide-react";
import { Phone, showToast, useRequireAuth } from "@/components/chrome";
import { t } from "@/lib/strings";

function SearchForm() {
  const ready = useRequireAuth();
  const router = useRouter();
  const params = useSearchParams();
  const [query, setQuery] = useState(params.get("q") ?? "");

  const submit = () => {
    const value = query.trim();
    if (!value) {
      showToast("info", t("toast.info"), t("search.blank"));
      return;
    }
    router.push(`/trainings?q=${encodeURIComponent(value)}`);
  };

  if (!ready) return <div className="min-h-dvh bg-black" />;

  return (
    <Phone pad={false}>
      <div className="flex items-center gap-3 px-4 py-4">
        <button aria-label="Kembali" onClick={() => router.back()}><ArrowLeft size={22} /></button>
        <div className="flex flex-1 items-center rounded-lg border border-white">
          <input
            autoFocus
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={(event) => { if (event.key === "Enter") submit(); }}
            placeholder={t("home.search_trainings")}
            className="w-full bg-transparent px-3 py-2 outline-none"
          />
          {query ? (
            <button aria-label="Hapus" onClick={() => setQuery("")} className="px-1"><X size={20} /></button>
          ) : null}
          <button aria-label="Cari" onClick={submit} className="rounded-r-md bg-white p-2 text-black"><Search size={20} /></button>
        </div>
      </div>
    </Phone>
  );
}

export default function SearchPage() {
  return (
    <Suspense fallback={<div className="min-h-dvh bg-black" />}>
      <SearchForm />
    </Suspense>
  );
}
