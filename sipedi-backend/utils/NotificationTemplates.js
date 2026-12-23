// Template teks notifikasi Sipedi Tapak Suci (khusus Bahasa Indonesia).

export const CATEGORY_BY_TYPE = {
    first_workout: "achievements",
    session_milestone: "achievements",
    streak: "achievements",
    unfinished_training: "reminders",
    streak_at_risk: "reminders",
    class_assigned: "assign",
    program_assigned: "assign",
    program_self_enrolled: "assign",
    training_reviewed: "assign",
    training_reminder_day_before: "reminders",
    training_reminder_1h: "reminders",
    // Notifikasi admin (dashboard web). Kategori "admin" tidak punya saklar preferensi.
    daily_summary: "admin",
    training_dropoff: "admin",
    training_milestone: "admin",
    email_failed: "admin",
};

// Layar tujuan saat notifikasi diketuk
export const ROUTE_BY_TYPE = {
    first_workout: "notifications",
    session_milestone: "notifications",
    streak: "notifications",
    unfinished_training: "unfinished-training",
    streak_at_risk: "program-list",
    class_assigned: "tapaksuci",
    program_assigned: "program-list",
    program_self_enrolled: "program-list",
    training_reviewed: "report",
    training_reminder_day_before: "program-list",
    training_reminder_1h: "program-list",
    // Admin: nama halaman di dashboard
    daily_summary: "dashboard",
    training_dropoff: "daftar-latihan",
    training_milestone: "daftar-latihan",
    email_failed: "dashboard",
};

const dayLabel = (isoDate) =>
    new Date(`${isoDate}T12:00:00+07:00`).toLocaleDateString("id-ID", {
        day: "numeric",
        month: "short",
        timeZone: "Asia/Jakarta",
    });

const TEXT = {
    first_workout: (p) => ({
        title: "Latihan pertama selesai!",
        body: `${p.training_name} selesai. Awal yang kuat.`,
    }),
    session_milestone: (p) => ({
        title: `Sesi ke-${p.count}!`,
        body: `Anda sudah berlatih ${p.count} kali di Sipedi Tapak Suci.`,
    }),
    streak: (p) => ({
        title: `${p.days} hari berturut-turut`,
        body: "Pertahankan ritmenya!",
    }),
    unfinished_training: (p) => ({
        title: "Latihan belum selesai",
        body: `${p.training_name} tinggal ${p.remaining} gerakan lagi. Lanjutkan sekarang?`,
    }),
    streak_at_risk: (p) => ({
        title: `Runtutan ${p.days} hari hampir putus`,
        body: "Satu sesi singkat hari ini sudah cukup.",
    }),
    class_assigned: (p) => ({
        title: "Terdaftar di kelas baru",
        body: `Pelatih mendaftarkan Anda ke kelas ${p.class_name} (${p.class_type} - ${p.age_group_name}${p.weight_class_name ? ` • ${p.weight_class_name}` : ""}${p.seni_category_name ? ` • ${p.seni_category_name}` : ""}).`,
    }),
    program_assigned: (p) => ({
        title: "Terdaftar di jurnal kepelatihan",
        body: `Anda didaftarkan ke jurnal "${p.program_name}"${p.class_name ? ` (${p.class_name}${p.age_group_name ? ` - ${p.age_group_name}` : ""}${p.weight_class_name ? ` • ${p.weight_class_name}` : ""}${p.seni_category_name ? ` • ${p.seni_category_name}` : ""})` : " (Jurnal Umum)"}.`,
    }),
    program_self_enrolled: (p) => ({
        title: "Berhasil mengikuti jurnal umum",
        body: `Anda kini terdaftar di jurnal umum "${p.program_name}"${p.class_name ? ` (${p.class_name})` : ""}. Pengingat jadwal latihan akan aktif otomatis.`,
    }),
    training_reviewed: (p) => ({
        title: p.review_status === "Approved" ? "Latihan disetujui pelatih" : "Catatan evaluasi pelatih",
        body: `${p.training_name}: ${p.review_status === "Approved" ? "Sudah dicek & sesuai" : "Perlu perbaikan"}${p.coach_feedback ? ` — "${p.coach_feedback}"` : "."}`,
    }),
    training_reminder_day_before: (p) => ({
        title: `Jadwal latihan besok (${dayLabel(p.schedule_date)})`,
        body: `Besok ada ${p.session_count} sesi latihan pada jurnal "${p.program_name}"${p.sessions_summary ? `: ${p.sessions_summary}` : "."}`,
    }),
    training_reminder_1h: (p) => ({
        title: `Latihan ${p.slot} dimulai 1 jam lagi`,
        body: `Sesi "${p.training_name}" (${p.start_time} - ${p.end_time}) pada jurnal "${p.program_name}" segera dimulai.`,
    }),

    // ----- Admin -----
    daily_summary: (p) => ({
        title: `Ringkasan ${dayLabel(p.date)}`,
        body: `${p.new_users} pengguna baru, ${p.sessions} sesi selesai oleh ${p.active_users} pengguna (${p.minutes} menit).`
            + (p.top_training_name ? ` Teratas: ${p.top_training_name} (${p.top_training_count}x).` : ""),
    }),
    training_dropoff: (p) => ({
        title: `Banyak berhenti di tengah: ${p.training_name}`,
        body: `${p.stalled} dari ${p.total} pengguna tidak melanjutkan (${p.percent}%) dalam ${p.window_days} hari terakhir. Periksa durasi atau susunan gerakannya.`,
    }),
    training_milestone: (p) => ({
        title: `${p.training_name}: ${p.count} penyelesaian`,
        body: `Latihan ini sudah diselesaikan ${p.count} kali.`,
    }),
    email_failed: (p) => ({
        title: "Email gagal terkirim",
        body: `"${p.subject}" ke ${p.recipient} gagal${p.failures > 1 ? ` (${p.failures}x dalam jam ini)` : ""}. ${p.reason}`,
    }),
};

export const normalizeLang = () => "id";

const normalizeParams = (params) => {
    if (typeof params === "string") {
        try {
            return JSON.parse(params);
        } catch {
            return {};
        }
    }
    return params ?? {};
};

export const renderNotification = (type, params) => {
    const template = TEXT[type];
    if (!template) return { title: "Sipedi Tapak Suci", body: "" };
    return template(normalizeParams(params));
};
