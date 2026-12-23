"use client";

import { useRouter } from "next/navigation";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { setIsFirstLaunch } from "@/store/authSlice";
import { t } from "@/lib/strings";
import { useEffect, useState } from "react";

const slides = [
  { image: "/images/boxing-onboard.png", title: t("onboarding.choose_your_martial_art"), subtitle: t("onboarding.subtitle_1") },
  { image: "/images/workout-onboard.png", title: t("onboarding.no_equipment_training"), subtitle: t("onboarding.subtitle_2") },
  { image: "/images/start-now.png", title: t("onboarding.start_now"), subtitle: t("onboarding.subtitle_3") },
];

export default function OnboardingPage() {
  const dispatch = useAppDispatch();
  const router = useRouter();
  const { isFirstLaunch, isLoggedIn } = useAppSelector((state) => state.auth);
  const [index, setIndex] = useState(0);
  const last = index === slides.length - 1;

  useEffect(() => {
    if (!isFirstLaunch) return;
    router.replace(isLoggedIn ? "/home" : "/welcome");
  }, [isFirstLaunch, isLoggedIn, router]);

  const finish = () => {
    dispatch(setIsFirstLaunch());
    router.replace("/welcome");
  };

  if (isFirstLaunch) return <div className="min-h-dvh bg-black" />;

  const slide = slides[index];

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-[430px] flex-col bg-black text-white">
      <div className="flex flex-1 flex-col items-center justify-center px-6 pt-8">
        <img src={slide.image} alt="" className="h-[46vh] w-full object-contain" />
        <h1 className="mt-2 text-center text-2xl font-bold uppercase">{slide.title}</h1>
        <p className="mt-2 text-center text-base leading-6 text-neutral-200">{slide.subtitle}</p>
      </div>
      <div className="px-5 pb-8">
        <div className="mb-8 flex justify-center gap-2">
          {slides.map((_, i) => (
            <span key={i} className={`h-[3px] rounded-sm ${i === index ? "w-6 bg-white" : "w-2.5 bg-slate-500"}`} />
          ))}
        </div>
        {last ? (
          <button onClick={finish} className="w-full rounded-md bg-white py-4 font-bold uppercase text-black">
            {t("onboarding.get_started")}
          </button>
        ) : (
          <div className="flex gap-4">
            <button onClick={() => setIndex(slides.length - 1)} className="flex-1 rounded-md border border-white py-4 font-bold uppercase">
              {t("onboarding.skip")}
            </button>
            <button onClick={() => setIndex(index + 1)} className="flex-1 rounded-md bg-white py-4 font-bold uppercase text-black">
              {t("onboarding.next")}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
