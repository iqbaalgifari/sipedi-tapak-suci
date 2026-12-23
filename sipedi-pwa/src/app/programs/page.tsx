"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { CalendarOff, ChevronRight } from "lucide-react";
import { PageTitle, Phone, ScreenLoader, TabBar, showToast, useRequireAuth } from "@/components/chrome";
import { PERIOD_LABEL, t } from "@/lib/strings";
import { martialArtRepository } from "@/lib/repositories";

export default function ProgramsPage() {
  const ready = useRequireAuth();
  const [tab, setTab] = useState<"mine" | "public">("mine");
  const [loading, setLoading] = useState(true);
  const [programs, setPrograms] = useState<any[]>([]);
  const [publicPrograms, setPublicPrograms] = useState<any[]>([]);
  const [enrollingId, setEnrollingId] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const [mineRes, pubRes] = await Promise.all([
        martialArtRepository.GetMyPrograms(),
        martialArtRepository.GetPublicPrograms(),
      ]);
      if (mineRes?.status === 200) setPrograms(mineRes.data ?? []);
      if (pubRes?.status === 200) setPublicPrograms(pubRes.data ?? []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (ready) load();
  }, [ready, load]);

  const handleEnroll = async (programId: string) => {
    setEnrollingId(programId);
    try {
      const res = await martialArtRepository.EnrollPublicProgram(programId);
      showToast("success", t("toast.success"), res?.message || t("program.enroll_success"));
      await load();
    } catch (err: any) {
      showToast("error", t("toast.error"), err?.response?.data?.message || err?.message || "Gagal mendaftar ke jurnal.");
    } finally {
      setEnrollingId(null);
    }
  };

  const activeList = tab === "mine" ? programs : publicPrograms;

  return (
    <Phone>
      <PageTitle>{t("program.title")}</PageTitle>
      <div className="mb-3 flex gap-2 px-3.5">
        <button
          type="button"
          onClick={() => setTab("mine")}
          className={`flex-1 rounded-full px-4 py-2 text-xs font-bold transition ${
            tab === "mine" ? "bg-white text-black" : "bg-neutral-900 text-neutral-300"
          }`}
        >
          {t("program.tab_mine")} ({programs.length})
        </button>
        <button
          type="button"
          onClick={() => setTab("public")}
          className={`flex-1 rounded-full px-4 py-2 text-xs font-bold transition ${
            tab === "public" ? "bg-white text-black" : "bg-neutral-900 text-neutral-300"
          }`}
        >
          {t("program.tab_public")} ({publicPrograms.length})
        </button>
      </div>
      {!ready || loading ? (
        <ScreenLoader />
      ) : activeList.length === 0 ? (
        <div className="flex flex-col items-center gap-2 px-6 py-20 text-center">
          <CalendarOff size={48} className="text-neutral-500" />
          <p className="text-lg font-bold">
            {tab === "mine" ? t("program.empty_title") : t("program.public_empty_title")}
          </p>
          <p className="text-sm text-neutral-400">
            {tab === "mine" ? t("program.empty_message") : t("program.public_empty_message")}
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-3 px-3.5">
          {activeList.map((prog) => (
            <div key={prog.id} className="rounded-2xl bg-neutral-900 p-4">
              <Link href={`/programs/${prog.id}`} className="block">
                <div className="flex items-center justify-between">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="rounded-full bg-blue-900 px-2.5 py-0.5 text-[11px] font-bold text-blue-300">
                      {PERIOD_LABEL[prog.period_type] ?? prog.period_type}
                    </span>
                    {prog.is_public ? (
                      <span className="rounded-full bg-sky-950 px-2.5 py-0.5 text-[11px] font-bold text-sky-300">
                        {t("program.public_badge")}
                      </span>
                    ) : null}
                    {prog.class?.class_name ? (
                      <span className="rounded-full bg-neutral-800 px-2.5 py-0.5 text-[11px] text-neutral-200">
                        {prog.class.class_name} ({prog.class.class_type})
                        {prog.age_group?.age_group_name ? ` • ${prog.age_group.age_group_name}` : ""}
                        {prog.weight_class?.weight_class_name ? ` • ${prog.weight_class.weight_class_name}` : ""}
                        {prog.seni_category?.category_name ? ` • ${prog.seni_category.category_name}` : ""}
                      </span>
                    ) : null}
                  </div>
                  <ChevronRight size={18} className="text-neutral-400" />
                </div>
                <p className="mt-2 text-[17px] font-bold">{prog.program_name}</p>
                {prog.coach?.name ? (
                  <p className="mt-0.5 text-xs text-neutral-400">Pelatih: {prog.coach.name}</p>
                ) : null}
                {prog.program_description ? (
                  <p className="mt-1 line-clamp-2 text-[13px] text-neutral-400">{prog.program_description}</p>
                ) : null}
                <div className="mt-2 flex items-center justify-between text-xs">
                  <span className="text-neutral-400">{prog.start_date} s/d {prog.end_date}</span>
                  <span className="font-bold text-blue-400">{t("program.sessions_count", { count: prog.total_schedules ?? 0 })}</span>
                </div>
              </Link>
              {tab === "public" ? (
                <div className="mt-3 border-t border-neutral-800 pt-3">
                  {prog.is_enrolled ? (
                    <span className="inline-block rounded-full bg-teal-950 px-3 py-1 text-xs font-bold text-teal-300">
                      {t("program.enrolled_badge")}
                    </span>
                  ) : (
                    <button
                      type="button"
                      disabled={enrollingId === prog.id}
                      onClick={() => handleEnroll(prog.id)}
                      className="w-full rounded-full bg-blue-600 px-4 py-2 text-xs font-bold text-white transition hover:bg-blue-500 disabled:opacity-60"
                    >
                      {enrollingId === prog.id ? t("program.enrolling") : t("program.enroll_btn")}
                    </button>
                  )}
                </div>
              ) : null}
            </div>
          ))}
        </div>
      )}
      <TabBar />
    </Phone>
  );
}
