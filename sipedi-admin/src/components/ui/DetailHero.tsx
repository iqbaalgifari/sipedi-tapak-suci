import { useState } from "react";
import { Dumbbell } from "lucide-react";
import CopyLinkButton from "@/components/ui/CopyLinkButton";

type DetailHeroProps = {
  image?: string | null;
  eyebrow: string;
  title: string;
  description?: string;
  stats?: string[];
  shareUrl?: string;
  shareLabel?: string;
};

export default function DetailHero({ image, eyebrow, title, description, stats = [], shareUrl, shareLabel }: DetailHeroProps) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const src = image && failedSrc !== image ? image : null;

  return (
    <section className="admin-hero-card relative overflow-hidden rounded-3xl bg-linear-to-br from-neutral-800 to-black p-6 text-white sm:p-8">
      <div
        className="pointer-events-none absolute -right-16 top-1/2 size-72 -translate-y-1/2 rounded-full opacity-90"
        style={{
          background:
            "radial-gradient(circle at 30% 30%, color-mix(in srgb, var(--admin-hero-text) 20%, var(--admin-hero-from)), var(--admin-hero-to) 65%)",
        }}
      />

      <div className="relative flex flex-col gap-5 sm:flex-row sm:items-center">
        <div className="size-28 shrink-0 overflow-hidden rounded-2xl bg-white/10 ring-4 ring-white/10 sm:size-32">
          {src ? (
            <img src={src} alt={title} onError={() => setFailedSrc(image ?? null)} className="size-full object-cover" />
          ) : (
            <div className="flex size-full items-center justify-center text-white/40">
              <Dumbbell size={32} />
            </div>
          )}
        </div>

        <div className="min-w-0">
          <p className="text-sm text-white/70">{eyebrow}</p>
          <h1 className="mt-1 break-words text-2xl font-bold sm:text-4xl">{title}</h1>
          {description && <p className="mt-2 max-w-2xl text-sm text-white/70">{description}</p>}
          {(stats.length > 0 || shareUrl) && (
            <div className="mt-4 flex flex-wrap items-center gap-2">
              {stats.map((s) => (
                <span key={s} className="rounded-full bg-white/10 px-3 py-1 text-xs">{s}</span>
              ))}
              {shareUrl && <CopyLinkButton variant="pill" url={shareUrl} label={shareLabel} />}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}