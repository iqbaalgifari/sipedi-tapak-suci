import dayjs from "dayjs";
import utc from "dayjs/plugin/utc.js";
import timezone from "dayjs/plugin/timezone.js";
import { Op, fn, col } from "sequelize";
import User from "../models/UsersModel.js";
import Notification from "../models/NotificationModel.js";
import Training from "../models/TrainingModel.js";
import UserTrainingList from "../models/UserTrainingList.js";
import UserExerciseProgress from "../models/UserExercisesList.js";
import UserCompletedTraining from "../models/UserCompletedTraining.js";
import { createNotification } from "./NotificationService.js";

dayjs.extend(utc);
dayjs.extend(timezone);

export const TZ = "Asia/Jakarta";

export const DROPOFF = {
    WINDOW_DAYS: 30,
    STALLED_AFTER_DAYS: 7,
    MIN_TOTAL: 10,
    MIN_RATE: 0.7,
};
export const TRAINING_MILESTONES = [10, 50, 100, 250, 500, 1000];

export const getAdminIds = async () => {
    const admins = await User.findAll({
        where: { role: "Admin", activation_status: "Active" },
        attributes: ["id"],
        raw: true,
    });
    return admins.map((a) => a.id);
};

export const notifyAdmins = async ({ type, params, dedupeKey }) => {
    const adminIds = await getAdminIds();
    for (const userId of adminIds) {
        try {
            await createNotification({ userId, type, params, dedupeKey });
        } catch (error) {
            console.error("[admin-notify] gagal untuk admin", userId, error.message);
        }
    }
};

export const notifyTrainingMilestone = async ({ trainingId, trainingName, adminId = null }) => {
    try {
        const training = adminId
            ? { admin_id: adminId }
            : await Training.findByPk(trainingId, { attributes: ["admin_id"], raw: true });
        const ownerId = training?.admin_id ?? null;

        const count = await UserCompletedTraining.count({ where: { training_id: trainingId } });
        if (!TRAINING_MILESTONES.includes(count)) return;

        const params = { training_id: trainingId, training_name: trainingName, count };
        const dedupeKey = `training_milestone:${trainingId}:${count}`;
        if (ownerId) {
            await createNotification({ userId: ownerId, type: "training_milestone", params, dedupeKey });
        } else {
            await notifyAdmins({ type: "training_milestone", params, dedupeKey });
        }
    } catch (error) {
        console.error("[admin-notify] gagal membuat notifikasi milestone latihan:", error.message);
    }
};

const maskEmail = (email) => {
    const [name, domain] = String(email ?? "").split("@");
    if (!domain) return "***";
    return `${name.slice(0, 2)}***@${domain}`;
};

export const notifyEmailFailed = async ({ recipient, subject, reason }) => {
    try {
        const dedupeKey = `email_failed:${dayjs().tz(TZ).format("YYYY-MM-DD-HH")}`;
        const params = {
            subject: String(subject ?? "").slice(0, 80),
            recipient: maskEmail(recipient),
            reason: String(reason ?? "tidak diketahui").slice(0, 160),
            failures: 1,
        };

        for (const userId of await getAdminIds()) {
            const existing = await Notification.findOne({ where: { user_id: userId, dedupe_key: dedupeKey } });
            if (existing) {
                const previous = typeof existing.params === "string" ? JSON.parse(existing.params) : existing.params;
                await existing.update({
                    params: { ...params, failures: (previous?.failures ?? 1) + 1 },
                    is_read: false,
                    read_at: null,
                });
            } else {
                await createNotification({ userId, type: "email_failed", params, dedupeKey });
            }
        }
    } catch (error) {
        console.error("[admin-notify] gagal membuat notifikasi email gagal:", error.message);
    }
};

export const buildDailySummary = async (date, adminId = null) => {
    const start = dayjs.tz(date, TZ).startOf("day");
    const range = { [Op.between]: [start.toDate(), start.endOf("day").toDate()] };

    const [newUsers, completed] = await Promise.all([
        User.count({ where: { role: "User", createdAt: range } }),
        UserCompletedTraining.findAll({
            where: { ...(adminId ? { admin_id: adminId } : {}), createdAt: range },
            attributes: ["user_id", "training_id", "training_name", "duration_seconds"],
            raw: true,
        }),
    ]);

    const needEstimate = [...new Set(completed.filter((r) => !(r.duration_seconds > 0)).map((r) => r.training_id))];
    const estimates = needEstimate.length
        ? Object.fromEntries(
            (await Training.findAll({ where: { id: { [Op.in]: needEstimate } }, attributes: ["id", "estimated_minutes"], raw: true }))
                .map((t) => [t.id, t.estimated_minutes ?? 0])
        )
        : {};
    const minutes = completed.reduce(
        (sum, r) => sum + (r.duration_seconds > 0 ? Math.max(1, Math.round(r.duration_seconds / 60)) : (estimates[r.training_id] ?? 0)),
        0
    );

    const perTraining = new Map();
    for (const r of completed) {
        const entry = perTraining.get(r.training_id) ?? { name: r.training_name, count: 0 };
        entry.count++;
        perTraining.set(r.training_id, entry);
    }
    const top = [...perTraining.entries()].sort((a, b) => b[1].count - a[1].count)[0];

    return {
        date,
        new_users: newUsers,
        sessions: completed.length,
        active_users: new Set(completed.map((r) => r.user_id)).size,
        minutes,
        top_training_id: top?.[0] ?? null,
        top_training_name: top?.[1].name ?? null,
        top_training_count: top?.[1].count ?? 0,
    };
};

export const findDroppedTrainings = async (adminId = null) => {
    const now = dayjs();
    const windowStart = now.subtract(DROPOFF.WINDOW_DAYS, "day").toDate();
    const stalledBefore = now.subtract(DROPOFF.STALLED_AFTER_DAYS, "day");

    const adminTrainingIds = adminId
        ? (await Training.findAll({ where: { admin_id: adminId }, attributes: ["id"], raw: true })).map((t) => t.id)
        : null;
    if (adminId && adminTrainingIds.length === 0) return [];

    const inProgress = await UserTrainingList.findAll({
        where: {
            status: "In progress",
            createdAt: { [Op.gte]: windowStart },
            ...(adminTrainingIds ? { training_id: { [Op.in]: adminTrainingIds } } : {}),
        },
        attributes: ["user_id", "training_id", "training_name", "createdAt"],
        raw: true,
    });
    if (inProgress.length === 0) return [];

    const lastRows = await UserExerciseProgress.findAll({
        where: { user_id: { [Op.in]: inProgress.map((r) => r.user_id) }, status: "Completed" },
        attributes: ["user_id", [fn("MAX", col("updatedAt")), "last_at"]],
        group: ["user_id"],
        raw: true,
    });
    const lastMap = Object.fromEntries(lastRows.map((r) => [r.user_id, r.last_at]));

    const stalled = new Map();
    for (const row of inProgress) {
        const started = dayjs(row.createdAt);
        const lastDone = lastMap[row.user_id] ? dayjs(lastMap[row.user_id]) : null;
        const lastActivity = lastDone && lastDone.isAfter(started) ? lastDone : started;
        if (!lastActivity.isBefore(stalledBefore)) continue;

        const entry = stalled.get(row.training_id) ?? { name: row.training_name, count: 0 };
        entry.count++;
        stalled.set(row.training_id, entry);
    }
    if (stalled.size === 0) return [];

    const trainingIds = [...stalled.keys()];
    const completedRows = await UserCompletedTraining.findAll({
        where: { training_id: { [Op.in]: trainingIds }, createdAt: { [Op.gte]: windowStart } },
        attributes: ["training_id", [fn("COUNT", col("id")), "total"]],
        group: ["training_id"],
        raw: true,
    });
    const completedMap = Object.fromEntries(completedRows.map((r) => [r.training_id, Number(r.total)]));

    const result = [];
    for (const [trainingId, { name, count }] of stalled) {
        const total = count + (completedMap[trainingId] ?? 0);
        const rate = count / total;
        if (total >= DROPOFF.MIN_TOTAL && rate >= DROPOFF.MIN_RATE) {
            result.push({
                training_id: trainingId,
                training_name: name,
                stalled: count,
                total,
                percent: Math.round(rate * 100),
                window_days: DROPOFF.WINDOW_DAYS,
            });
        }
    }
    return result;
};
