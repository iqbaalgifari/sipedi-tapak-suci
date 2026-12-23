const DEFAULT_WEB_URL = "https://strikely.my.id";

const webBaseUrl = () =>
  (import.meta.env.VITE_WEB_URL || DEFAULT_WEB_URL).replace(/\/+$/, "");

export const trainingDeeplink = (id: string) =>
  `${webBaseUrl()}/training/${encodeURIComponent(id)}`;

export async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fallback
  }

  try {
    const textarea = document.createElement("textarea");
    textarea.value = text;
    textarea.setAttribute("readonly", "");
    textarea.style.position = "fixed";
    textarea.style.opacity = "0";
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}
