export const MAX_IMAGE_SIZE = 5 * 1024 * 1024;   // 5 MB
export const MAX_VIDEO_SIZE = 50 * 1024 * 1024;  // 50 MB
export const MAX_BULK_ITEMS = 10;
export const MAX_TOTAL_SIZE = 150 * 1024 * 1024; // 150 MB

const toMB = (bytes) => `${Math.round(bytes / 1024 / 1024)} MB`;

export const checkFileSize = (file, maxSize, label = "File") => {
    if (!file) return null;
    if (file.truncated || file.size > maxSize) {
        return `${label} terlalu besar. Ukuran maksimal ${toMB(maxSize)}.`;
    }
    return null;
};

export const checkBulkLimits = (items, files) => {
    if (items.length > MAX_BULK_ITEMS) {
        return `Maksimal ${MAX_BULK_ITEMS} item dalam satu permintaan.`;
    }
    const total = files.filter(Boolean).reduce((sum, f) => sum + f.size, 0);
    if (total > MAX_TOTAL_SIZE) {
        return `Total ukuran file terlalu besar. Maksimal ${toMB(MAX_TOTAL_SIZE)} per permintaan.`;
    }
    return null;
};
