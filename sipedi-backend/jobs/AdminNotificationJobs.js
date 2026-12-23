import cron from "node-cron";
import dayjs from "dayjs";
import utc from "dayjs/plugin/utc.js";
import timezone from "dayjs/plugin/timezone.js";
import { TZ, buildDailySummary, findDroppedTrainings, getAdminIds } from "../utils/AdminNotificationService.js";
import { createNotification } from "../utils/NotificationService.js";

dayjs.extend(utc);
dayjs.extend(timezone);

const SEND_EMPTY_SUMMARY = false;

export const runDailySummary = async () => {
    const yesterday = dayjs().tz(TZ).subtract(1, "day").format("YYYY-MM-DD");
    for (const adminId of await getAdminIds()) {
        const summary = await buildDailySummary(yesterday, adminId);
        if (!SEND_EMPTY_SUMMARY && summary.new_users === 0 && summary.sessions === 0) continue;

        await createNotification({
            userId: adminId,
            type: "daily_summary",
            params: summary,
            dedupeKey: `daily_summary:${yesterday}`,
        });
    }
};

export const runTrainingDropoffCheck = async () => {
    const now = dayjs().tz(TZ);
    const weekStart = now.subtract((now.day() + 6) % 7, "day").format("YYYY-MM-DD");

    for (const adminId of await getAdminIds()) {
        for (const item of await findDroppedTrainings(adminId)) {
            await createNotification({
                userId: adminId,
                type: "training_dropoff",
                params: item,
                dedupeKey: `training_dropoff:${item.training_id}:${weekStart}`,
            });
        }
    }
};

const safely = (name, job) => async () => {
    try {
        await job();
    } catch (error) {
        console.error(`[jobs] ${name} gagal:`, error);
    }
};

export const startAdminNotificationJobs = () => {
    if (process.env.ENABLE_JOBS === "false") return;

    cron.schedule("0 7 * * *", safely("admin-daily-summary", runDailySummary), { timezone: TZ });
    cron.schedule("0 8 * * *", safely("admin-training-dropoff", runTrainingDropoffCheck), { timezone: TZ });
    console.log("[jobs] Penjadwal notifikasi admin aktif (WIB)");
};
