export const parseItems = (body) => {
    if (body.items) {
        const parsed = typeof body.items === "string" ? JSON.parse(body.items) : body.items;
        return { isBulk: true, items: Array.isArray(parsed) ? parsed : [parsed] };
    }
    return { isBulk: false, items: [body] };
};

export const toArray = (file) => (file === undefined || file === null ? [] : [].concat(file));

export const msg = (isBulk, index, text) => (isBulk ? `Baris #${index + 1}: ${text}` : text);

export const parseIds = (req, paramName) => {
    const raw = req.body?.ids ?? req.params?.[paramName];
    const ids = [...new Set([].concat(raw ?? []).filter(Boolean))];
    return { isBulk: Array.isArray(req.body?.ids), ids };
};

export const pickDefined = (obj) =>
    Object.fromEntries(Object.entries(obj).filter(([, v]) => v !== undefined));

export const pickMeasure = (src) => {
    const repetition = src.repetition;
    const countdown = src.countdown ?? src.countdown_seconds;
    const distance = src.distance;

    const filled = [
        ["repetition", repetition],
        ["countdown_seconds", countdown],
        ["distance", distance],
    ].filter(([, v]) => v !== undefined && v !== null && v !== "");

    if (filled.length !== 1) {
        return { error: "Pilih tepat satu target: repetisi, hitung mundur, atau jarak." };
    }

    const [key, raw] = filled[0];
    const num = Number(raw);
    if (!Number.isFinite(num) || num <= 0) {
        const labels = {
            repetition: "Repetisi",
            countdown_seconds: "Hitung mundur",
            distance: "Jarak",
        };
        return { error: `${labels[key]} harus berupa angka lebih dari 0.` };
    }

    return { values: { repetition: null, countdown_seconds: null, distance: null, [key]: num } };
};
