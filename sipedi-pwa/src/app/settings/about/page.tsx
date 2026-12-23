"use client";

import { useState } from "react";
import { Phone, ScreenLoader, StackHeader, useRequireAuth } from "@/components/chrome";
import { t } from "@/lib/strings";

export default function AboutPage() {
  const ready = useRequireAuth();
  const [loading, setLoading] = useState(true);

  return (
    <Phone pad={false}>
      <StackHeader title={t("header.about")} />
      {!ready ? <ScreenLoader /> : (
        <div className="relative h-[calc(100dvh-64px)]">
          {loading ? <ScreenLoader /> : null}
          <iframe
            title={t("settings.about")}
            src="https://iqbalghifar.vercel.app/"
            className="h-full w-full border-0 bg-white"
            onLoad={() => setLoading(false)}
          />
        </div>
      )}
    </Phone>
  );
}
