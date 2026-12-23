import dayjs from "dayjs";
import utc from "dayjs/plugin/utc.js";
import timezone from "dayjs/plugin/timezone.js";
import { Op } from "sequelize";
import messaging from "../config/firebase.js";
import Notification from "../models/NotificationModel.js";
import DeviceToken from "../models/DeviceTokenModel.js";
import NotificationPreference from "../models/NotificationPreferenceModel.js";
import UserCompletedTraining from "../models/UserCompletedTraining.js";
import { getUserStats } from "./StatsHelper.js";
import { CATEGORY_BY_TYPE, ROUTE_BY_TYPE, renderNotification } from "./NotificationTemplates.js";

dayjs.extend(utc);
dayjs.extend(timezone);

const TZ = "Asia/Jakarta";
const SESSION_MILESTONES = [5, 10, 25, 50, 100, 250, 500];
const STREAK_MILESTONES = [3, 7, 14, 30, 60, 100];

const DEAD_TOKEN_CODES = new Set([
    "messaging/registration-token-not-registered",
    "messaging/invalid-registration-token",
]);

export const getPreferences = async (userId) => {
    try {
        const [pref] = await NotificationPreference.findOrCreate({
            where: { user_id: userId },
            defaults: { user_id: userId },
        });
        return pref;
    } catch {
        return NotificationPreference.findOne({ where: { user_id: userId } });
    }
};

const sendPush = async (notification) => {
    if (!messaging) return;

    try {
        const tokens = await DeviceToken.findAll({ where: { user_id: notification.user_id } });
        if (tokens.length === 0) return;

        const { title, body } = renderNotification(notification.type, notification.params);
        const messages = tokens.map((device) => ({
            token: device.token,
            notification: { title, body },
            data: {
                notification_id: String(notification.id),
                type: notification.type,
                route: ROUTE_BY_TYPE[notification.type] ?? "notifications",
            },
            android: { priority: "high", notification: { channelId: "default" } },
        }));

        const result = await messaging.sendEach(messages);

        const deadTokens = [];
        result.responses.forEach((response, index) => {
            if (!response.success && DEAD_TOKEN_CODES.has(response.error?.code)) {
                deadTokens.push(tokens[index].token);
            }
        });
        if (deadTokens.length > 0) {
            await DeviceToken.destroy({ where: { token: { [Op.in]: deadTokens } } });
        }
    } catch (error) {
        console.error("[push] Gagal mengirim push:", error.message);
    }
};

/**
 * Simpan notifikasi ke daftar lalu kirim push.
 * Notifikasi bertipe "assign" (class_assigned, program_assigned) dan "admin" selalu dikirim.
 */
export const createNotification = async ({ userId, type, params = {}, dedupeKey }) => {
    const category = CATEGORY_BY_TYPE[type];
    if (!category) throw new Error(`Tipe notifikasi tidak dikenal: ${type}`);

    if (category === "achievements" || category === "reminders") {
        const pref = await getPreferences(userId);
        if (pref && pref[category] === false) return null;
    }

    const exists = await Notification.findOne({
        where: { user_id: userId, dedupe_key: dedupeKey },
        attributes: ["id"],
    });
    if (exists) return null;

    let notification;
    try {
        notification = await Notification.create({ user_id: userId, type, params, dedupe_key: dedupeKey });
    } catch (error) {
        if (error.name === "SequelizeUniqueConstraintError") return null;
        throw error;
    }

    await sendPush(notification);
    return notification;
};

export const notifyTrainingCompleted = async ({ userId, trainingName }) => {
    try {
        const sessions = await UserCompletedTraining.count({ where: { user_id: userId } });

        if (sessions === 1) {
            await createNotification({
                userId,
                type: "first_workout",
                params: { training_name: trainingName },
                dedupeKey: "first_workout",
            });
        } else if (SESSION_MILESTONES.includes(sessions)) {
            await createNotification({
                userId,
                type: "session_milestone",
                params: { count: sessions },
                dedupeKey: `session_milestone:${sessions}`,
            });
        }

        const { streak } = await getUserStats(userId);
        if (STREAK_MILESTONES.includes(streak)) {
            const startedOn = dayjs().tz(TZ).subtract(streak - 1, "day").format("YYYY-MM-DD");
            await createNotification({
                userId,
                type: "streak",
                params: { days: streak },
                dedupeKey: `streak:${streak}:${startedOn}`,
            });
        }
    } catch (error) {
        console.error("[notify] Gagal membuat notifikasi pencapaian:", error);
    }
};
