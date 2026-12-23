import Exercises from "../models/Excercises.js";
import Training from "../models/TrainingModel.js";
import { getAthleteCoachIds } from "../utils/CoachScopeHelper.js";
import { Op, literal } from "sequelize";

const resolvePlatformScope = (req) => {
    const tokenAuds = [].concat(req.user?.aud ?? []);
    const hasAdminToken = req.user?.role === "Admin" && tokenAuds.includes("admin");
    const tokenPlatform = req.user ? (hasAdminToken ? "admin" : "app") : null;
    const headerPlatform = req.headers["x-client-platform"];

    if (headerPlatform && tokenPlatform && headerPlatform !== tokenPlatform) {
        return { error: { status: 403, message: "Platform klien tidak sesuai dengan token." } };
    }
    if (headerPlatform === "admin" && !hasAdminToken) {
        return { error: { status: 403, message: "Platform klien tidak sesuai dengan token." } };
    }

    return { isAdmin: hasAdminToken };
};

const getAllowedAdminIds = async (req, scope) => {
    if (scope.isAdmin) return [req.user.id];
    if (!req.user?.id) return null;
    return getAthleteCoachIds(req.user.id);
};

export const GetAllTrainings = async (req, res) => {
    try {
        const scope = resolvePlatformScope(req);
        if (scope.error) {
            return res.status(scope.error.status).json({ status: scope.error.status, message: scope.error.message });
        }

        const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
        const pageSize = Math.min(Math.max(parseInt(req.query.limit, 10) || 12, 1), 50);
        const search = typeof req.query.search === "string" ? req.query.search.trim() : "";

        const allowedAdminIds = await getAllowedAdminIds(req, scope);
        if (Array.isArray(allowedAdminIds) && allowedAdminIds.length === 0) {
            return res.status(200).json({
                status: 200,
                message: "Berhasil mengambil daftar latihan.",
                data: [],
                pagination: { page, limit: pageSize, totalItems: 0, totalPages: 1 },
            });
        }

        const where = {
            ...(allowedAdminIds ? { admin_id: { [Op.in]: allowedAdminIds } } : {}),
            ...(search ? { training_name: { [Op.like]: `%${search}%` } } : {}),
        };

        const { count, rows } = await Training.findAndCountAll({
            attributes: {
                exclude: ["updatedAt"],
                include: [
                    [literal("(SELECT COUNT(*) FROM exercises WHERE exercises.training_id = trainings.id)"), "exerciseCount"],
                ],
            },
            where: Object.keys(where).length ? where : undefined,
            include: [
                {
                    model: Exercises,
                    as: "exercises",
                    attributes: { exclude: ["createdAt", "updatedAt"] },
                    separate: true,
                    order: [["exercise_name", "ASC"]],
                },
            ],
            order: [["createdAt", "DESC"]],
            limit: pageSize,
            offset: (page - 1) * pageSize,
            distinct: true,
        });

        return res.status(200).json({
            status: 200,
            message: "Berhasil mengambil daftar latihan.",
            data: rows,
            pagination: {
                page,
                limit: pageSize,
                totalItems: count,
                totalPages: Math.max(Math.ceil(count / pageSize), 1),
            },
        });
    } catch (error) {
        console.error("Internal server 500 error!", error);
        return res.status(500).json({ status: 500, message: "Terjadi kesalahan pada server." });
    }
};

export const SearchTrainings = async (req, res) => {
    try {
        const scope = resolvePlatformScope(req);
        if (scope.error) {
            return res.status(scope.error.status).json({ status: scope.error.status, message: scope.error.message });
        }

        const limitInt = Math.min(Math.max(parseInt(req.query.limit, 10) || 20, 1), 50);
        const search = typeof req.query.search === "string" ? req.query.search.trim() : "";
        const allowedAdminIds = await getAllowedAdminIds(req, scope);

        if (Array.isArray(allowedAdminIds) && allowedAdminIds.length === 0) {
            return res.status(200).json({
                status: 200,
                message: "Berhasil mencari latihan.",
                data: [],
            });
        }

        const where = {
            ...(allowedAdminIds ? { admin_id: { [Op.in]: allowedAdminIds } } : {}),
            ...(search ? { training_name: { [Op.like]: `%${search}%` } } : {}),
        };

        const trainings = await Training.findAll({
            attributes: { exclude: ["createdAt", "updatedAt"] },
            include: [
                {
                    model: Exercises,
                    as: "exercises",
                    attributes: { exclude: ["createdAt", "updatedAt"] },
                },
            ],
            where: Object.keys(where).length ? where : undefined,
            order: [["training_name", "ASC"]],
            limit: limitInt,
        });

        return res.status(200).json({
            status: 200,
            message: "Berhasil mencari latihan.",
            data: trainings,
        });
    } catch (error) {
        console.error("Internal server 500 error!", error);
        return res.status(500).json({ status: 500, message: "Terjadi kesalahan pada server." });
    }
};

export const GetTrainingDetailsByTrainingId = async (req, res) => {
    try {
        const scope = resolvePlatformScope(req);
        if (scope.error) {
            return res.status(scope.error.status).json({ status: scope.error.status, message: scope.error.message });
        }

        const trainingId = req.params.trainingId;
        const allowedAdminIds = await getAllowedAdminIds(req, scope);
        if (Array.isArray(allowedAdminIds) && allowedAdminIds.length === 0) {
            return res.status(404).json({ status: 404, message: "Latihan tidak ditemukan." });
        }

        const training = await Training.findOne({
            where: {
                id: trainingId,
                ...(allowedAdminIds ? { admin_id: { [Op.in]: allowedAdminIds } } : {}),
            },
            include: [
                {
                    model: Exercises,
                    as: "exercises",
                    attributes: { exclude: ["createdAt", "updatedAt"] },
                },
            ],
        });

        if (!training) {
            return res.status(404).json({ status: 404, message: "Latihan tidak ditemukan." });
        }

        return res.status(200).json({
            status: 200,
            message: "Berhasil mengambil detail latihan.",
            data: training,
        });
    } catch (error) {
        console.error("Internal server 500 error!", error);
        return res.status(500).json({ status: 500, message: "Terjadi kesalahan pada server." });
    }
};

export const GetExercisesByTrainingId = async (req, res) => {
    try {
        const scope = resolvePlatformScope(req);
        if (scope.error) {
            return res.status(scope.error.status).json({ status: scope.error.status, message: scope.error.message });
        }

        const trainingId = req.params.trainingId ?? req.query.trainingId;
        if (!trainingId) {
            return res.status(400).json({ status: 400, message: "ID latihan wajib diisi." });
        }

        const allowedAdminIds = await getAllowedAdminIds(req, scope);
        if (allowedAdminIds) {
            if (allowedAdminIds.length === 0) {
                return res.status(404).json({ status: 404, message: "Latihan tidak ditemukan." });
            }
            const allowedTraining = await Training.findOne({
                where: { id: trainingId, admin_id: { [Op.in]: allowedAdminIds } },
                attributes: ["id"],
                raw: true,
            });
            if (!allowedTraining) {
                return res.status(404).json({ status: 404, message: "Latihan tidak ditemukan." });
            }
        }

        const exercises = await Exercises.findAll({
            where: { training_id: trainingId },
            order: [["exercise_name", "ASC"]],
        });

        return res.status(200).json({
            status: 200,
            message: "Berhasil mengambil daftar gerakan.",
            data: exercises,
        });
    } catch (error) {
        console.error("Internal server 500 error!", error);
        return res.status(500).json({ status: 500, message: "Terjadi kesalahan pada server." });
    }
};
