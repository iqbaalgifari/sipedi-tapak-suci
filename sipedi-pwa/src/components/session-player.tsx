"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Camera,
  Check,
  ChevronRight,
  Dumbbell,
  FileText,
  Image as ImageIcon,
  Loader2,
  Pause,
  Play,
  ShieldCheck,
  SkipBack,
  SkipForward,
  Video,
} from "lucide-react";
import { ConfirmModal, ScreenLoader, showToast } from "@/components/chrome";
import { convertToCountdown, errorMessage, exerciseAmount, sortByName } from "@/lib/format";
import { martialArtRepository, publicRepository } from "@/lib/repositories";
import { t } from "@/lib/strings";
import { useTrainingStopwatch } from "@/lib/stopwatch";

type Exercise = {
  id?: string;
  exercise_id?: string;
  exercise_name: string;
  exercise_image?: string | null;
  exercise_video?: string | null;
  repetition?: number | null;
  countdown_seconds?: number | null;
  distance?: number | null;
  status?: string;
};

function beep() {
  try {
    const ctx = new AudioContext();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.frequency.value = 880;
    gain.gain.value = 0.08;
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.18);
    osc.onended = () => ctx.close();
  } catch {
    /* audio optional */
  }
}

function ExercisePanel({ uri, name }: { uri?: string | null; name: string }) {
  if (uri) return <img src={uri} alt="" className="h-full w-full object-cover" />;
  return (
    <div className="flex h-full w-full items-center justify-center bg-neutral-950 px-8">
      <p className="text-center text-3xl font-bold uppercase">{name}</p>
    </div>
  );
}

function useCountdown(seed: number, token: number, running: boolean, onDone: () => void) {
  const [left, setLeft] = useState(seed);
  const onDoneRef = useRef(onDone);
  const leftRef = useRef(seed);
  onDoneRef.current = onDone;

  useEffect(() => {
    leftRef.current = seed;
    setLeft(seed);
  }, [seed, token]);

  useEffect(() => {
    if (!running) return;
    if (leftRef.current <= 0) {
      onDoneRef.current();
      return;
    }
    const id = window.setInterval(() => {
      leftRef.current -= 1;
      setLeft(leftRef.current);
      if (leftRef.current <= 0) {
        window.clearInterval(id);
        onDoneRef.current();
      }
    }, 1000);
    return () => window.clearInterval(id);
  }, [running, seed, token]);

  return left;
}

function Ring({ total, left, size = 120, children }: { total: number; left: number; size?: number; children: React.ReactNode }) {
  const r = 48;
  const c = 2 * Math.PI * r;
  const ratio = total > 0 ? Math.max(left, 0) / total : 0;
  return (
    <div className="relative" style={{ width: size, height: size }}>
      <svg viewBox="0 0 120 120" className="h-full w-full -rotate-90">
        <circle cx="60" cy="60" r={r} fill="none" stroke="rgba(255,255,255,0.18)" strokeWidth="6" />
        <circle
          cx="60" cy="60" r={r} fill="none" stroke="white" strokeWidth="6" strokeLinecap="round"
          strokeDasharray={c} strokeDashoffset={c * (1 - ratio)}
        />
      </svg>
      <div className="absolute inset-0 flex items-center justify-center text-[38px] font-extrabold">{children}</div>
    </div>
  );
}

export function SessionPlayer({ trainingId, status }: { trainingId: string; status: "start" | "continue" }) {
  const router = useRouter();
  const { flush } = useTrainingStopwatch(trainingId);
  const [exercise, setExercise] = useState<Exercise[]>([]);
  const [loading, setLoading] = useState(true);
  const [timer, setTimer] = useState(true);
  const [restSeconds, setRestSeconds] = useState<number[]>([]);
  const [index, setIndex] = useState(0);
  const [menu, setMenu] = useState(false);
  const [tutorial, setTutorial] = useState(false);
  const [restarting, setRestarting] = useState(false);
  const [confirmRestart, setConfirmRestart] = useState(false);
  const [paused, setPaused] = useState(false);
  const [restKey, setRestKey] = useState(0);
  const [restartCount, setRestartCount] = useState(0);
  const [proofStep, setProofStep] = useState(false);
  const [proofPhoto, setProofPhoto] = useState<File | null>(null);
  const [proofPhotoUrl, setProofPhotoUrl] = useState<string | null>(null);
  const [proofVideo, setProofVideo] = useState<File | null>(null);
  const [proofVideoUrl, setProofVideoUrl] = useState<string | null>(null);
  const [athleteNotes, setAthleteNotes] = useState("");
  const [submittingProof, setSubmittingProof] = useState(false);
  const photoInputRef = useRef<HTMLInputElement>(null);
  const photoCaptureInputRef = useRef<HTMLInputElement>(null);
  const videoInputRef = useRef<HTMLInputElement>(null);
  const videoCaptureInputRef = useRef<HTMLInputElement>(null);
  const finishing = useRef(false);

  useEffect(() => {
    return () => {
      if (proofPhotoUrl) URL.revokeObjectURL(proofPhotoUrl);
    };
  }, [proofPhotoUrl]);

  useEffect(() => {
    return () => {
      if (proofVideoUrl) URL.revokeObjectURL(proofVideoUrl);
    };
  }, [proofVideoUrl]);

  useEffect(() => {
    let lock: WakeLockSentinel | null = null;
    navigator.wakeLock?.request("screen").then((sentinel) => {
      lock = sentinel;
    }).catch(() => {});
    return () => {
      lock?.release().catch(() => {});
    };
  }, []);

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        if (status === "start") {
          const response = await publicRepository.GetExercisesByTraining(trainingId);
          const sorted = sortByName<Exercise>(response.data ?? []);
          if (!active) return;
          setExercise(sorted);
          setRestSeconds(sorted.map(() => 30));
        } else {
          const response = await martialArtRepository.GetInProgressExercise();
          const rows: Exercise[] = response.data ?? [];
          if (!active) return;
          if (rows.length === 0) {
            router.replace("/home");
            return;
          }
          const sorted = sortByName(rows);
          const current = sorted.findIndex((item) => item.status === "In progress");
          setExercise(sorted);
          if (current === -1 && sorted.every((item) => item.status === "Completed")) {
            setIndex(sorted.length - 1);
            setTimer(false);
            setProofStep(true);
          } else {
            setIndex(Math.max(current, 0));
          }
          setRestSeconds(sorted.map(() => 30));
        }
      } catch (error) {
        showToast("error", t("toast.error"), errorMessage(error, "Gagal memuat gerakan."));
      } finally {
        if (active) setLoading(false);
      }
    };
    if (trainingId) load();
    else setLoading(false);
    return () => {
      active = false;
    };
  }, [status, trainingId, router]);

  const current = exercise[index];
  const readyPhase = timer && index === 0 && status === "start";
  const restDuration = restSeconds[index] ?? 30;
  const exerciseDuration = current?.countdown_seconds ?? 30;
  const isDuration = current ? current.repetition == null && current.distance == null : false;

  const finishBreak = useCallback(() => {
    beep();
    setTimer(false);
    setPaused(false);
  }, []);

  const goNextOrFinish = useCallback(
    (completedIndex: number) => {
      if (completedIndex < exercise.length - 1) {
        const next = completedIndex + 1;
        setIndex(next);
        setPaused(false);
        setRestSeconds((prev) => prev.map((value, idx) => (idx === next ? 30 : value)));
        setRestKey((value) => value + 1);
        setTimer(true);
      } else {
        setPaused(true);
        setTimer(false);
        setProofStep(true);
      }
    },
    [exercise.length]
  );

  const handleSelectPhoto = (file: File | undefined) => {
    if (!file) return;
    if (file.type && !file.type.startsWith("image/")) {
      showToast("error", t("toast.error"), "Format foto tidak didukung. Pilih file gambar.");
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      showToast("error", t("toast.error"), "Ukuran foto bukti maksimal 10 MB.");
      return;
    }
    setProofPhoto(file);
    setProofPhotoUrl(URL.createObjectURL(file));
  };

  const handleSelectVideo = (file: File | undefined) => {
    if (!file) return;
    if (file.type && !file.type.startsWith("video/")) {
      showToast("error", t("toast.error"), "Format video tidak didukung. Pilih file video.");
      return;
    }
    if (file.size > 50 * 1024 * 1024) {
      showToast("error", t("toast.error"), "Ukuran video bukti maksimal 50 MB.");
      return;
    }
    setProofVideo(file);
    setProofVideoUrl(URL.createObjectURL(file));
  };

  const clearPhoto = () => {
    setProofPhoto(null);
    setProofPhotoUrl(null);
    if (photoInputRef.current) photoInputRef.current.value = "";
    if (photoCaptureInputRef.current) photoCaptureInputRef.current.value = "";
  };

  const clearVideo = () => {
    setProofVideo(null);
    setProofVideoUrl(null);
    if (videoInputRef.current) videoInputRef.current.value = "";
    if (videoCaptureInputRef.current) videoCaptureInputRef.current.value = "";
  };

  const submitCompletion = async (withProof: boolean) => {
    if (submittingProof) return;
    setSubmittingProof(true);
    try {
      await flush();
      const trimmedNotes = athleteNotes.trim();
      let payload: FormData | { athlete_notes?: string } | undefined;
      if (withProof && (proofPhoto || proofVideo)) {
        const fd = new FormData();
        if (proofPhoto) fd.append("photo", proofPhoto, proofPhoto.name || "bukti-latihan.jpg");
        if (proofVideo) fd.append("video", proofVideo, proofVideo.name || "bukti-latihan.mp4");
        if (trimmedNotes) fd.append("athlete_notes", trimmedNotes);
        payload = fd;
      } else if (trimmedNotes) {
        payload = { athlete_notes: trimmedNotes };
      }
      await martialArtRepository.CompleteTraining(trainingId, payload);
      router.replace(`/finished?trainingId=${trainingId}`);
    } catch (error) {
      showToast("error", t("toast.error"), errorMessage(error, "Gagal mengirim bukti latihan."));
    } finally {
      setSubmittingProof(false);
    }
  };

  async function finishExercise() {
    const item = exercise[index];
    if (!item || finishing.current) return;
    finishing.current = true;
    try {
      const isLast = index >= exercise.length - 1;
      if (item.status === "Completed") {
        goNextOrFinish(index);
        return;
      }
      await flush();
      const exerciseId = status === "start" ? item.id : item.exercise_id;
      const response = await martialArtRepository.FinishExercise(String(exerciseId));
      if (response.status === 201) {
        setExercise((prev) => prev.map((row, idx) => (idx === index ? { ...row, status: "Completed" } : row)));
        goNextOrFinish(index);
        if (!isLast) {
          martialArtRepository.CheckCompletionStatus(trainingId).catch(() => {});
        }
      }
    } catch (error) {
      showToast("error", t("toast.error"), errorMessage(error, "Gagal menyelesaikan gerakan."));
    } finally {
      finishing.current = false;
    }
  }

  const readyLeft = useCountdown(30, restartCount, readyPhase && !proofStep, finishBreak);
  const restLeft = useCountdown(restDuration, restKey, timer && !readyPhase && !menu && !tutorial && !proofStep, finishBreak);
  const workLeft = useCountdown(exerciseDuration, index * 1000 + restartCount, !timer && !menu && !tutorial && !proofStep && !paused && isDuration, () => {
    void finishExercise();
  });

  const restart = async () => {
    if (restarting) return;
    setRestarting(true);
    try {
      await flush();
      await martialArtRepository.RestartTraining();
      setExercise((prev) => prev.map((row) => ({ ...row, status: "In progress" })));
      setRestSeconds((prev) => prev.map(() => 30));
      setIndex(0);
      setPaused(false);
      setProofStep(false);
      clearPhoto();
      clearVideo();
      setRestKey((value) => value + 1);
      setRestartCount((value) => value + 1);
      setMenu(false);
      setConfirmRestart(false);
      setTimer(true);
    } catch (error) {
      showToast("error", t("toast.error"), errorMessage(error, "Gagal memulai ulang latihan."));
    } finally {
      setRestarting(false);
    }
  };

  if (loading || !current) {
    return <ScreenLoader />;
  }

  return (
    <div className="relative min-h-dvh bg-black text-white">
      <div className="h-[50vh]">
        <ExercisePanel uri={current.exercise_image} name={current.exercise_name} />
      </div>

      {readyPhase ? (
        <div className="absolute inset-0 z-20 flex flex-col bg-black">
          <div className="h-[60%]">
            <ExercisePanel uri={current.exercise_image} name={current.exercise_name} />
          </div>
          <div className="flex flex-1 flex-col items-center justify-between overflow-hidden px-6 pb-14 pt-11">
            <div className="text-center">
              <p className="text-[28px] font-bold uppercase">{t("start.ready")}</p>
              <p className="mt-2 text-xl font-bold uppercase">{current.exercise_name}</p>
            </div>

            {/* ring di tengah, panah menempel ke tepi kanan seperti di aplikasi native */}
            <div className="relative -mx-6 flex w-[calc(100%+3rem)] items-center justify-center">
              <Ring total={30} left={readyLeft} size={130}>{readyLeft}</Ring>
              <button aria-label={t("start.skip")} onClick={finishBreak} className="absolute -right-1 p-2">
                <ChevronRight size={28} />
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {timer && !readyPhase ? (
        <div className="absolute inset-0 z-20 flex flex-col bg-black">
          <div className="h-[48%]">
            <ExercisePanel uri={current.exercise_image} name={current.exercise_name} />
          </div>
          <div className="flex flex-1 flex-col justify-between px-5 pb-8 pt-4">
            <div>
              <p className="text-sm font-bold uppercase">{t("start.next", { current: index + 1, total: exercise.length })}</p>
              <div className="mt-1 flex items-center justify-between text-sm font-bold uppercase">
                <span>{current.exercise_name}</span>
                <span>{exerciseAmount(current)}</span>
              </div>
            </div>
            <div className="text-center">
              <p className="text-3xl font-bold uppercase">{t("start.rest")}</p>
              <p className="mt-2 text-5xl font-extrabold">{convertToCountdown(restLeft)}</p>
            </div>
            <div className="mx-auto flex w-full max-w-xs flex-col gap-3">
              <button
                onClick={() => {
                  setRestSeconds((prev) => prev.map((value, idx) => (idx === index ? restLeft + 20 : value)));
                  setRestKey((value) => value + 1);
                }}
                className="rounded-full border border-white py-4 text-lg uppercase"
              >
                +20
              </button>
              <button onClick={finishBreak} className="rounded-full bg-white py-4 text-lg font-bold uppercase text-black">
                {t("start.skip")}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {!timer && !proofStep ? (
        <>
          <button onClick={() => setMenu(true)} className="absolute left-4 top-4 z-30 rounded-full bg-white p-1 text-black">
            <ArrowLeft size={22} />
          </button>
          {current.exercise_video ? (
            <button onClick={() => setTutorial(true)} className="absolute right-4 top-4 z-30 rounded-full bg-white p-1 text-black">
              <Video size={22} />
            </button>
          ) : null}
        </>
      ) : null}

      <div className="flex h-[50vh] flex-col">
        <div className="flex h-2">
          {exercise.map((item, idx) => {
            const done = idx < index || (idx === index && item.status === "Completed");
            const active = idx === index && item.status !== "Completed";
            return <span key={idx} className={`h-2 flex-1 ${done ? "bg-blue-600" : active ? "bg-neutral-500" : "bg-transparent"}`} />;
          })}
        </div>
        <div className="flex flex-1 flex-col items-center justify-between px-8 pb-10 pt-10">
          <p className="text-center text-xl font-bold uppercase">{current.exercise_name}</p>
          {current.repetition != null ? (
            <p className="text-5xl font-extrabold">x{current.repetition}</p>
          ) : current.distance != null ? (
            <p className="text-5xl font-extrabold">{current.distance} m</p>
          ) : (
            <p className="text-6xl font-extrabold">{convertToCountdown(workLeft)}</p>
          )}
          <div className="flex w-full items-center gap-2.5">
            <button
              aria-label="Gerakan sebelumnya"
              disabled={index === 0}
              onClick={() => {
                if (index === 0 || finishing.current) return;
                setIndex(index - 1);
                setPaused(false);
                setTimer(false);
              }}
              className="flex h-[52px] w-14 items-center justify-center rounded-full bg-neutral-800 disabled:opacity-35"
            >
              <SkipBack size={20} />
            </button>
            {isDuration ? (
              <button
                aria-label={paused ? "Lanjut" : "Jeda"}
                onClick={() => setPaused((value) => !value)}
                className="flex h-[52px] flex-1 items-center justify-center rounded-full bg-white text-black"
              >
                {paused ? <Play size={26} /> : <Pause size={26} />}
              </button>
            ) : (
              <button
                aria-label="Selesai"
                onClick={() => void finishExercise()}
                className="flex h-[52px] flex-1 items-center justify-center rounded-full bg-white text-black"
              >
                <Check size={28} />
              </button>
            )}
            <button
              aria-label="Gerakan berikutnya"
              onClick={() => void finishExercise()}
              className="flex h-[52px] w-14 items-center justify-center rounded-full bg-neutral-800"
            >
              <SkipForward size={20} />
            </button>
          </div>
        </div>
      </div>

      {menu ? (
        <div className="absolute inset-0 z-40 flex flex-col justify-end bg-gradient-to-t from-black via-black to-black/70 px-4 pb-8">
          <div className="mb-16 flex flex-col items-center gap-5">
            <span className="rounded-full border-[6px] border-neutral-800 bg-neutral-900 p-4">
              <Dumbbell size={36} />
            </span>
            <p className="max-w-xs text-center text-3xl font-bold">{t("start.great")}</p>
          </div>
          <div className="mx-auto flex w-full max-w-xs flex-col">
            <button onClick={() => setMenu(false)} className="rounded-full bg-white py-4 font-extrabold text-black">
              {t("start.keep")}
            </button>
            <button onClick={() => setConfirmRestart(true)} className="py-4 font-bold text-blue-500">
              {t("start.restart")}
            </button>
            <button onClick={() => router.replace("/home")} className="py-4 underline">
              {t("start.later")}
            </button>
          </div>
        </div>
      ) : null}

      {tutorial && current.exercise_video ? (
        <div className="absolute inset-0 z-40 flex flex-col justify-between bg-black px-4 pb-6 pt-16">
          <div>
            <p className="text-sm font-bold uppercase text-blue-400">{t("start.tutorial")}</p>
            <p className="mt-2 text-3xl font-bold">{current.exercise_name}</p>
            <video src={current.exercise_video} controls className="mt-6 w-full rounded-2xl" />
          </div>
          <button onClick={() => setTutorial(false)} className="rounded-full bg-blue-600 py-4 text-lg font-medium">
            {t("start.continue")}
          </button>
        </div>
      ) : null}

      {proofStep ? (
        <div className="fixed inset-0 z-50 mx-auto flex max-w-md flex-col bg-black text-white">
          <input
            ref={photoInputRef}
            type="file"
            accept="image/jpeg,image/jpg,image/png,image/webp,image/heic,image/heif,image/*"
            className="hidden"
            onChange={(e) => {
              handleSelectPhoto(e.target.files?.[0]);
              e.currentTarget.value = "";
            }}
          />
          <input
            ref={photoCaptureInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            className="hidden"
            onChange={(e) => {
              handleSelectPhoto(e.target.files?.[0]);
              e.currentTarget.value = "";
            }}
          />
          <input
            ref={videoInputRef}
            type="file"
            accept="video/mp4,video/quicktime,video/webm,video/x-m4v,video/*"
            className="hidden"
            onChange={(e) => {
              handleSelectVideo(e.target.files?.[0]);
              e.currentTarget.value = "";
            }}
          />
          <input
            ref={videoCaptureInputRef}
            type="file"
            accept="video/*"
            capture="environment"
            className="hidden"
            onChange={(e) => {
              handleSelectVideo(e.target.files?.[0]);
              e.currentTarget.value = "";
            }}
          />

          <div className="flex-1 space-y-5 overflow-y-auto px-5 pb-40 pt-12">
            <div className="flex flex-col items-center text-center">
              <div className="flex h-[68px] w-[68px] items-center justify-center rounded-full bg-[#172554] text-[#2563eb]">
                <ShieldCheck size={34} />
              </div>
              <h2 className="mt-3 text-2xl font-bold">{t("start.proof_title")}</h2>
              <p className="mt-1.5 text-sm leading-relaxed text-neutral-400">{t("start.proof_subtitle")}</p>
            </div>

            {/* Bukti Foto (Opsional) */}
            <div className="space-y-3 rounded-2xl bg-neutral-900 p-4">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-2 text-base font-bold">
                  <ImageIcon size={20} className="text-[#2563eb]" />
                  Foto Latihan
                </span>
                <span className="text-xs text-neutral-400">Opsional • Maks 10 MB</span>
              </div>

              {proofPhotoUrl ? (
                <div className="space-y-2.5">
                  <img
                    src={proofPhotoUrl}
                    alt="Pratinjau foto bukti latihan"
                    className="h-48 w-full rounded-[14px] bg-neutral-800 object-cover"
                  />
                  <div className="flex gap-2.5">
                    <button
                      type="button"
                      disabled={submittingProof}
                      onClick={() => photoInputRef.current?.click()}
                      className="flex-1 rounded-xl bg-[#262626] py-2.5 text-sm font-medium text-white disabled:opacity-50"
                    >
                      {t("start.replace")}
                    </button>
                    <button
                      type="button"
                      disabled={submittingProof}
                      onClick={clearPhoto}
                      className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#fee2e2] py-2.5 text-sm font-medium text-[#dc2626] disabled:opacity-50"
                    >
                      {t("start.remove")}
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex gap-2.5">
                  <button
                    type="button"
                    disabled={submittingProof}
                    onClick={() => photoInputRef.current?.click()}
                    className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#262626] py-3 text-sm font-medium text-white transition active:scale-[0.99] disabled:opacity-50"
                  >
                    <ImageIcon size={18} className="text-white" />
                    {t("start.add_photo")}
                  </button>
                  <button
                    type="button"
                    disabled={submittingProof}
                    onClick={() => photoCaptureInputRef.current?.click()}
                    className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#262626] py-3 text-sm font-medium text-white transition active:scale-[0.99] disabled:opacity-50"
                  >
                    <Camera size={18} className="text-white" />
                    {t("start.take_photo")}
                  </button>
                </div>
              )}
            </div>

            {/* Bukti Video (Opsional) */}
            <div className="space-y-3 rounded-2xl bg-neutral-900 p-4">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-2 text-base font-bold">
                  <Video size={20} className="text-[#2563eb]" />
                  Video Latihan
                </span>
                <span className="text-xs text-neutral-400">Opsional • Maks 50 MB</span>
              </div>

              {proofVideoUrl ? (
                <div className="space-y-2.5">
                  <video
                    src={proofVideoUrl}
                    controls
                    playsInline
                    preload="metadata"
                    className="max-h-56 w-full rounded-[14px] bg-black"
                  />
                  <div className="flex gap-2.5">
                    <button
                      type="button"
                      disabled={submittingProof}
                      onClick={() => videoInputRef.current?.click()}
                      className="flex-1 rounded-xl bg-[#262626] py-2.5 text-sm font-medium text-white disabled:opacity-50"
                    >
                      {t("start.replace")}
                    </button>
                    <button
                      type="button"
                      disabled={submittingProof}
                      onClick={clearVideo}
                      className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#fee2e2] py-2.5 text-sm font-medium text-[#dc2626] disabled:opacity-50"
                    >
                      {t("start.remove")}
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex gap-2.5">
                  <button
                    type="button"
                    disabled={submittingProof}
                    onClick={() => videoInputRef.current?.click()}
                    className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#262626] py-3 text-sm font-medium text-white transition active:scale-[0.99] disabled:opacity-50"
                  >
                    <Video size={18} className="text-white" />
                    {t("start.add_video")}
                  </button>
                  <button
                    type="button"
                    disabled={submittingProof}
                    onClick={() => videoCaptureInputRef.current?.click()}
                    className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#262626] py-3 text-sm font-medium text-white transition active:scale-[0.99] disabled:opacity-50"
                  >
                    <Video size={18} className="text-white" />
                    {t("start.record_video")}
                  </button>
                </div>
              )}
            </div>

            {/* Catatan / Kendala Atlet (Opsional) */}
            <div className="space-y-2.5 rounded-2xl bg-neutral-900 p-4">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-2 text-base font-bold">
                  <FileText size={20} className="text-[#2563eb]" />
                  {t("start.notes_title")}
                </span>
                <span className="text-xs text-neutral-400">Opsional</span>
              </div>
              <textarea
                rows={3}
                maxLength={1000}
                disabled={submittingProof}
                value={athleteNotes}
                onChange={(e) => setAthleteNotes(e.target.value)}
                placeholder={t("start.notes_placeholder")}
                className="w-full rounded-xl bg-[#171717] p-3 text-sm text-white placeholder:text-neutral-500 outline-none focus:ring-2 focus:ring-blue-600 disabled:opacity-50"
              />
            </div>
          </div>

          <div className="space-y-2.5 border-t border-neutral-900 bg-black px-5 py-4">
            <button
              type="button"
              disabled={submittingProof}
              onClick={() => void submitCompletion(true)}
              className="flex w-full items-center justify-center gap-2 rounded-full bg-white py-3.5 text-base font-bold text-black transition active:scale-[0.99] disabled:opacity-75"
            >
              {submittingProof ? <Loader2 size={18} className="animate-spin text-black" /> : null}
              {submittingProof
                ? t("start.uploading_proof")
                : proofPhoto || proofVideo
                ? t("start.submit_with_proof")
                : t("start.finish_training")}
            </button>

            {proofPhoto || proofVideo ? (
              <button
                type="button"
                disabled={submittingProof}
                onClick={() => void submitCompletion(false)}
                className="w-full py-2 text-center text-sm font-medium text-neutral-400 disabled:opacity-50"
              >
                {t("start.skip_and_finish")}
              </button>
            ) : null}
          </div>
        </div>
      ) : null}

      <ConfirmModal
        open={confirmRestart}
        title={t("start.restart_title")}
        message={t("start.restart_message")}
        confirmLabel={t("start.restart")}
        loading={restarting}
        onConfirm={() => void restart()}
        onCancel={() => setConfirmRestart(false)}
      />
    </div>
  );
}
