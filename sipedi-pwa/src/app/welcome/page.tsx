"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { googleLogin, resetAuth } from "@/store/authSlice";
import { t } from "@/lib/strings";
import { showToast } from "@/components/chrome";

declare global {
  interface Window {
    google?: {
      accounts: {
        id: {
          initialize: (config: {
            client_id: string;
            callback: (response: { credential?: string }) => void;
            cancel_on_tap_outside?: boolean;
          }) => void;
          renderButton: (parent: HTMLElement, options: Record<string, string | number>) => void;
        };
      };
    };
  }
}

export default function WelcomePage() {
  const dispatch = useAppDispatch();
  const router = useRouter();
  const { isLoading, isLoggedIn, isFirstLaunch, isError, message } = useAppSelector((state) => state.auth);
  const buttonHost = useRef<HTMLDivElement>(null);
  const [scriptReady, setScriptReady] = useState(false);

  useEffect(() => {
    if (!isFirstLaunch) router.replace("/");
    else if (isLoggedIn) router.replace("/home");
  }, [isFirstLaunch, isLoggedIn, router]);

  useEffect(() => {
    if (isError && message) {
      showToast("error", t("toast.error"), message);
      dispatch(resetAuth());
    }
  }, [isError, message, dispatch]);

  useEffect(() => {
    const clientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;
    if (!clientId) return;

    const render = () => {
      if (!window.google || !buttonHost.current) return;
      buttonHost.current.innerHTML = "";
      window.google.accounts.id.initialize({
        client_id: clientId,
        cancel_on_tap_outside: true,
        callback: async (response) => {
          if (!response.credential) return;
          try {
            await dispatch(googleLogin(response.credential)).unwrap();
            router.replace("/home");
          } catch (error: unknown) {
            const err = error as { message?: string };
            showToast("error", t("toast.error"), err?.message || "Gagal masuk dengan Google. Silakan coba lagi.");
          }
        },
      });
      window.google.accounts.id.renderButton(buttonHost.current, {
        type: "standard",
        theme: "outline",
        size: "large",
        text: "continue_with",
        shape: "pill",
        width: Math.min(buttonHost.current.clientWidth || 360, 380),
        logo_alignment: "center",
      });
      setScriptReady(true);
    };

    if (window.google?.accounts?.id) {
      render();
      return;
    }
    const script = document.createElement("script");
    script.src = "https://accounts.google.com/gsi/client";
    script.async = true;
    script.onload = render;
    document.head.appendChild(script);
  }, [dispatch, router]);

  const missingClient = !process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;

  const warn = (event: FormEvent) => {
    event.preventDefault();
  };

  return (
    <div className="relative mx-auto flex min-h-dvh w-full max-w-[430px] flex-col overflow-hidden bg-black text-white">
      <img src="/images/tapak-suci.jpg" alt="" className="absolute inset-0 h-full w-full object-cover" />
      <div className="absolute inset-0 bg-black/55" />
      <div className="relative z-10 px-6 pt-16 text-center">
        <h1 className="text-[34px] font-bold uppercase">Sipedi Tapak Suci</h1>
        <p className="mt-1 text-[15px] font-medium uppercase">{t("welcome.subtitle")}</p>
      </div>
      <div className="relative z-10 mt-auto px-5 pb-10">
        <p className="mb-4 px-4 text-center text-sm leading-5 text-neutral-200">{t("welcome.description")}</p>
        {missingClient ? (
          <form onSubmit={warn} className="rounded-full bg-white px-4 py-4 text-center text-sm font-bold text-black">
            Set NEXT_PUBLIC_GOOGLE_CLIENT_ID
          </form>
        ) : (
          <div className="relative overflow-hidden rounded-full bg-white">
            {!scriptReady || isLoading ? (
              <div className="py-4 text-center text-sm font-bold uppercase text-black">
                {isLoading ? "..." : t("welcome.continue")}
              </div>
            ) : null}
            <div ref={buttonHost} className={`flex justify-center py-1 ${scriptReady && !isLoading ? "" : "absolute opacity-0"}`} />
          </div>
        )}
      </div>
    </div>
  );
}
