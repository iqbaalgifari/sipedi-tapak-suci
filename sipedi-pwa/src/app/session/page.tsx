"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { Phone, ScreenLoader, useRequireAuth } from "@/components/chrome";
import { SessionPlayer } from "@/components/session-player";

function SessionScreen() {
  const ready = useRequireAuth();
  const params = useSearchParams();
  const trainingId = params.get("trainingId") ?? "";
  const status = params.get("status") === "continue" ? "continue" : "start";

  if (!ready) {
    return (
      <Phone pad={false}>
        <ScreenLoader />
      </Phone>
    );
  }

  return (
    <Phone pad={false}>
      <SessionPlayer trainingId={trainingId} status={status} />
    </Phone>
  );
}

export default function SessionPage() {
  return (
    <Suspense fallback={<div className="min-h-dvh bg-black" />}>
      <SessionScreen />
    </Suspense>
  );
}
