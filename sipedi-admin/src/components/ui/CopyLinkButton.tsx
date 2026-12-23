import { useEffect, useRef, useState } from "react";
import { Check, Link2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import { copyText } from "@/utils/deeplink";

type CopyLinkButtonProps = {
  url: string;
  label?: string;
  variant?: "icon" | "pill";
  className?: string;
};

export default function CopyLinkButton({
  url,
  label,
  variant = "icon",
  className = "",
}: CopyLinkButtonProps) {
  const { t } = useTranslation();
  const [copied, setCopied] = useState(false);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    };
  }, []);

  const handleCopy = async () => {
    const ok = await copyText(url);
    if (!ok) return;
    setCopied(true);
    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => setCopied(false), 2000);
  };

  if (variant === "pill") {
    return (
      <button
        type="button"
        onClick={handleCopy}
        title={url}
        aria-label={label ?? t("ui.copy")}
        className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium transition cursor-pointer ${
          copied
            ? "bg-teal-500 text-white"
            : "bg-white/15 text-white hover:bg-white hover:text-black"
        } ${className}`}
      >
        {copied ? <Check size={14} /> : <Link2 size={14} />}
        <span>{copied ? t("ui.copied") : t("ui.copy")}</span>
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={handleCopy}
      title={copied ? t("ui.copied") : url}
      aria-label={label ?? t("ui.copy")}
      className={`flex size-9 items-center justify-center rounded-full backdrop-blur transition cursor-pointer ${
        copied
          ? "bg-teal-500 text-white"
          : "bg-black/40 text-white hover:bg-white hover:text-black"
      } ${className}`}
    >
      {copied ? <Check size={16} /> : <Link2 size={16} />}
    </button>
  );
}
