import Notification from "../models/NotificationModel.js";
import DeviceToken from "../models/DeviceTokenModel.js";
import { getPreferences } from "../utils/NotificationService.js";
import { ROUTE_BY_TYPE, renderNotification } from "../utils/NotificationTemplates.js";

const serverError = (res, error) => {
    console.error("Internal server 500 error!", error);
    return res.status(500).json({ status: 500, message: "Terjadi kesalahan pada server." });
};

export const RegisterDeviceToken = async (req, res) => {
    try {
        const userId = req.user.id;
        const { token, platform = "android" } = req.body;

        if (typeof token !== "string" || token.length < 20 || token.length > 255) {
            return res.status(400).json({ status: 400, message: "Token perangkat tidak valid." });
        }
        if (!["android", "ios"].includes(platform)) {
            return res.status(400).json({ status: 400, message: "Platform perangkat tidak valid." });
        }

        const existing = await DeviceToken.findOne({ where: { token } });
        if (existing) {
            await existing.update({ user_id: userId, platform, language: "id-ID" });
        } else {
            await DeviceToken.create({ user_id: userId, token, platform, language: "id-ID" });
        }

        return res.status(200).json({ status: 200, message: "Token perangkat berhasil disimpan." });
    } catch (error) {
        return serverError(res, error);
    }
};

export const RemoveDeviceToken = async (req, res) => {
    try {
        const { token } = req.body;
        if (typeof token !== "string" || !token) {
            return res.status(400).json({ status: 400, message: "Token perangkat tidak valid." });
        }

        await DeviceToken.destroy({ where: { user_id: req.user.id, token } });

        return res.status(200).json({ status: 200, message: "Token perangkat berhasil dihapus." });
    } catch (error) {
        return serverError(res, error);
    }
};

export const GetNotifications = async (req, res) => {
    try {
        const userId = req.user.id;
        const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
        const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 20, 1), 50);

        const [{ count, rows }, unreadCount] = await Promise.all([
            Notification.findAndCountAll({
                where: { user_id: userId },
                order: [["createdAt", "DESC"]],
                limit,
                offset: (page - 1) * limit,
            }),
            Notification.count({ where: { user_id: userId, is_read: false } }),
        ]);

        const data = rows.map((n) => {
            const { title, body } = renderNotification(n.type, n.params);
            return {
                id: n.id,
                type: n.type,
                title,
                body,
                params: n.params,
                route: ROUTE_BY_TYPE[n.type] ?? "notifications",
                is_read: n.is_read,
                createdAt: n.createdAt,
            };
        });

        return res.status(200).json({
            status: 200,
            message: "Berhasil mengambil daftar notifikasi.",
            data,
            unread_count: unreadCount,
            pagination: { page, limit, totalItems: count, totalPages: Math.max(Math.ceil(count / limit), 1) },
        });
    } catch (error) {
        return serverError(res, error);
    }
};

export const GetUnreadCount = async (req, res) => {
    try {
        const unreadCount = await Notification.count({ where: { user_id: req.user.id, is_read: false } });
        return res.status(200).json({
            status: 200,
            message: "Berhasil mengambil jumlah notifikasi belum dibaca.",
            data: { unread_count: unreadCount },
        });
    } catch (error) {
        return serverError(res, error);
    }
};

export const MarkAsRead = async (req, res) => {
    try {
        const userId = req.user.id;
        const notification = await Notification.findOne({ where: { id: req.params.notificationId, user_id: userId } });
        if (!notification) {
            return res.status(404).json({ status: 404, message: "Notifikasi tidak ditemukan." });
        }

        if (!notification.is_read) {
            await notification.update({ is_read: true, read_at: new Date() });
        }

        return res.status(200).json({ status: 200, message: "Notifikasi ditandai sudah dibaca." });
    } catch (error) {
        return serverError(res, error);
    }
};

export const MarkAllAsRead = async (req, res) => {
    try {
        await Notification.update(
            { is_read: true, read_at: new Date() },
            { where: { user_id: req.user.id, is_read: false } }
        );
        return res.status(200).json({ status: 200, message: "Semua notifikasi ditandai sudah dibaca." });
    } catch (error) {
        return serverError(res, error);
    }
};

export const GetNotificationPreferences = async (req, res) => {
    try {
        const pref = await getPreferences(req.user.id);
        return res.status(200).json({
            status: 200,
            message: "Berhasil mengambil preferensi notifikasi.",
            data: { achievements: pref?.achievements ?? true, reminders: pref?.reminders ?? true },
        });
    } catch (error) {
        return serverError(res, error);
    }
};

export const UpdateNotificationPreferences = async (req, res) => {
    try {
        const changes = {};
        for (const key of ["achievements", "reminders"]) {
            if (typeof req.body[key] === "boolean") changes[key] = req.body[key];
        }
        if (Object.keys(changes).length === 0) {
            return res.status(400).json({ status: 400, message: "Tidak ada perubahan yang disimpan." });
        }

        const pref = await getPreferences(req.user.id);
        await pref.update(changes);

        return res.status(200).json({
            status: 200,
            message: "Preferensi notifikasi berhasil diperbarui.",
            data: { achievements: pref.achievements, reminders: pref.reminders },
        });
    } catch (error) {
        return serverError(res, error);
    }
};
