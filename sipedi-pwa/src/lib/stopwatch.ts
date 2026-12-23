"use client";

import { useCallback, useEffect, useRef } from "react";
import { martialArtRepository } from "@/lib/repositories";

const SYNC_INTERVAL_MS = 30_000;

export function useTrainingStopwatch(trainingId: string) {
  const startedAt = useRef<number | null>(null);
  const pendingMs = useRef(0);
  const queue = useRef<Promise<void>>(Promise.resolve());

  const pause = useCallback(() => {
    if (startedAt.current !== null) {
      pendingMs.current += Date.now() - startedAt.current;
      startedAt.current = null;
    }
  }, []);

  const resume = useCallback(() => {
    if (startedAt.current === null) startedAt.current = Date.now();
  }, []);

  const sendPending = useCallback(async () => {
    if (startedAt.current !== null) {
      const now = Date.now();
      pendingMs.current += now - startedAt.current;
      startedAt.current = now;
    }
    const seconds = Math.floor(pendingMs.current / 1000);
    if (seconds <= 0 || !trainingId) return;
    pendingMs.current -= seconds * 1000;
    try {
      await martialArtRepository.SaveTrainingTime(trainingId, seconds);
    } catch {
      pendingMs.current += seconds * 1000;
    }
  }, [trainingId]);

  const flush = useCallback(() => {
    queue.current = queue.current.then(() => sendPending());
    return queue.current;
  }, [sendPending]);

  useEffect(() => {
    resume();
    const interval = window.setInterval(() => {
      void flush();
    }, SYNC_INTERVAL_MS);
    const onVisibility = () => {
      if (document.visibilityState === "visible") resume();
      else {
        pause();
        void flush();
      }
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", onVisibility);
      pause();
      void flush();
    };
  }, [flush, pause, resume]);

  return { flush };
}
