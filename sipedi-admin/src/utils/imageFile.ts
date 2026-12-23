export const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];
export const MAX_IMAGE_SIZE = 5 * 1024 * 1024;

export const validateImage = (file: File | null | undefined, required: boolean): true | string => {
  if (!file) return required ? "Gambar wajib dipilih." : true;
  if (!IMAGE_TYPES.includes(file.type)) return "Hanya gambar JPG, PNG, atau WEBP yang diperbolehkan.";
  if (file.size > MAX_IMAGE_SIZE) return "Ukuran gambar maksimal 5 MB.";
  return true;
};

export const VIDEO_TYPES = ["video/mp4", "video/quicktime", "video/x-matroska"];
export const MAX_VIDEO_SIZE = 50 * 1024 * 1024;
export const MAX_TOTAL_SIZE = 150 * 1024 * 1024;

export const toMB = (bytes: number) => `${Math.round(bytes / 1024 / 1024)} MB`;

export const validateVideo = (file: File | null | undefined, required: boolean): true | string => {
  if (!file) return required ? "Video wajib dipilih." : true;
  if (!VIDEO_TYPES.includes(file.type)) return "Hanya video MP4, MOV, atau MKV yang diperbolehkan.";
  if (file.size > MAX_VIDEO_SIZE) return `Ukuran video maksimal ${toMB(MAX_VIDEO_SIZE)}.`;
  return true;
};
