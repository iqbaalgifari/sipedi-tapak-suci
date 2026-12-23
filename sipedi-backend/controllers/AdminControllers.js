import crypto from "crypto";
import cloudinary from "../config/cloudinary.js";
import db from "../config/db.js";
import Exercises from "../models/Excercises.js";
import { Op, fn, col, literal, where as sqlWhere } from "sequelize";
import { getUserStats, minutesForRows, parseDateRange } from "../utils/StatsHelper.js";
import User from "../models/UsersModel.js";
import Email from "../models/EmailsModel.js";
import Token from "../models/RefreshTokensModel.js";
import Training from "../models/TrainingModel.js";
import Class from "../models/ClassModel.js";
import AgeGroup from "../models/AgeGroupModel.js";
import WeightClass from "../models/WeightClassModel.js";
import SeniCategory from "../models/SeniCategoryModel.js";
import ClassMember from "../models/ClassMemberModel.js";
import TrainingProgram from "../models/TrainingProgramModel.js";
import ProgramEnrollment from "../models/ProgramEnrollmentModel.js";
import SessionAttendance from "../models/SessionAttendanceModel.js";
import { msg, parseIds, parseItems, pickDefined, toArray, pickMeasure } from "../utils/BulkHelper.js";
import { MAX_IMAGE_SIZE, MAX_VIDEO_SIZE, checkFileSize, checkBulkLimits } from "../utils/FileValidator.js";
import { deleteFromCloudinary } from "../utils/CloudinaryHelper.js";
import UserCompletedTraining from "../models/UserCompletedTraining.js";
import Notification from "../models/NotificationModel.js";
import AdminThemePreference from "../models/AdminThemePreferenceModel.js";
import { CATEGORY_BY_TYPE, ROUTE_BY_TYPE, renderNotification } from "../utils/NotificationTemplates.js";
import { createNotification } from "../utils/NotificationService.js";

const EXERCISE_FOLDER = "TapakSuci/trainings/exercises";
const TRAINING_FOLDER = "TapakSuci/trainings";
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const uploadImage = (filePath, folder = EXERCISE_FOLDER) =>
    cloudinary.uploader.upload(filePath, { folder, resource_type: "image" });

const uploadVideo = (filePath) =>
    new Promise((resolve, reject) => {
        cloudinary.uploader.upload_large(
            filePath,
            {
                folder: EXERCISE_FOLDER,
                resource_type: "video",
                chunk_size: 6_000_000,
            },
            (error, result) => (error ? reject(error) : resolve(result))
        );
    });

const assertUploaded = (result, label) => {
    if (!result?.secure_url || !result?.public_id) {
        throw new Error(`Unggahan ${label} gagal mendapatkan URL.`);
    }
    return result;
};

const fullMeasure = (values = {}) => ({
    repetition: null,
    countdown_seconds: null,
    distance: null,
    ...values,
});

const mapFilesToItems = (files, field, count) => {
    const result = Array(count).fill(null);
    let indexed = false;

    for (let i = 0; i < count; i++) {
        const raw = files?.[`${field}_${i}`];
        if (!raw) continue;
        const list = toArray(raw);
        if (list.length > 1) return { error: `${field}_${i} hanya boleh berisi satu file.` };
        result[i] = list[0];
        indexed = true;
    }
    if (indexed) return { files: result };

    const plain = toArray(files?.[field]);
    if (plain.length === 0) return { files: result };
    if (plain.length === count) return { files: plain };

    return {
        error: `Jumlah ${field} (${plain.length}) tidak sama dengan jumlah data (${count}). Jika hanya sebagian item yang memiliki ${field}, gunakan field berindeks ${field}_0, ${field}_1, dst.`,
    };
};

const MAX_ESTIMATED_MINUTES = 600;
const parseEstimatedMinutes = (value) => {
    if (value === undefined || value === null) return null;
    if (typeof value === "string" && value.trim() === "") return null;
    const n = Number(value);
    return Number.isInteger(n) && n >= 1 && n <= MAX_ESTIMATED_MINUTES ? n : null;
};
const ESTIMATED_MINUTES_ERROR = `Perkiraan waktu harus bilangan bulat antara 1 sampai ${MAX_ESTIMATED_MINUTES} menit.`;

// ============================
// LATIHAN (TRAININGS)
// ============================

export const GetTrainings = async (req, res) => {
    try {
        const adminId = req.user.id;
        const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
        const pageSize = Math.min(Math.max(parseInt(req.query.limit, 10) || 12, 1), 100);
        const search = typeof req.query.search === "string" ? req.query.search.trim() : "";

        const where = {
            admin_id: adminId,
            ...(search ? { training_name: { [Op.like]: `%${search}%` } } : {}),
        };

        const { count, rows } = await Training.findAndCountAll({
            where,
            attributes: {
                include: [
                    [literal("(SELECT COUNT(*) FROM exercises WHERE exercises.training_id = trainings.id)"), "exerciseCount"],
                ],
            },
            order: [["createdAt", "DESC"]],
            limit: pageSize,
            offset: (page - 1) * pageSize,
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

export const GetTrainingById = async (req, res) => {
    try {
        const { trainingId } = req.params;
        const training = await Training.findOne({
            where: { id: trainingId, admin_id: req.user.id },
            include: [{ model: Exercises, as: "exercises", order: [["createdAt", "ASC"]] }],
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

export const AddTraining = async (req, res) => {
    try {
        const adminId = req.user.id;
        const { isBulk, items } = parseItems(req.body);
        const images = toArray(req.files?.image);

        if (images.length !== items.length) {
            return res.status(400).json({
                status: 400,
                message: `Jumlah gambar (${images.length}) harus sama dengan jumlah data (${items.length}).`,
            });
        }

        const limitError = checkBulkLimits(items, images);
        if (limitError) return res.status(400).json({ status: 400, message: limitError });

        const allowedTypes = ["image/jpg", "image/jpeg", "image/png", "image/webp"];
        const namesInRequest = new Set();

        for (let i = 0; i < items.length; i++) {
            const name = String(items[i]?.name ?? "").trim();
            const description = String(items[i]?.description ?? "").trim();
            const { estimated_minutes } = items[i];
            const image = images[i];

            if (!name || !description) {
                return res.status(400).json({ status: 400, message: msg(isBulk, i, "Nama dan deskripsi latihan wajib diisi.") });
            }
            if (namesInRequest.has(name.toLowerCase())) {
                return res.status(400).json({ status: 400, message: msg(isBulk, i, `Nama "${name}" ganda dalam permintaan yang sama.`) });
            }
            namesInRequest.add(name.toLowerCase());

            if (parseEstimatedMinutes(estimated_minutes) === null) {
                return res.status(400).json({ status: 400, message: msg(isBulk, i, ESTIMATED_MINUTES_ERROR) });
            }

            const trainingMatched = await Training.findOne({ where: { training_name: name, admin_id: adminId } });
            if (trainingMatched) {
                return res.status(400).json({ status: 400, message: msg(isBulk, i, `Latihan "${name}" sudah ada.`) });
            }

            if (!allowedTypes.includes(image.mimetype)) {
                return res.status(400).json({
                    status: 400,
                    message: msg(isBulk, i, `Tipe file ${image.mimetype} tidak didukung. Gunakan JPEG, JPG, PNG, atau WEBP.`),
                });
            }

            const sizeError = checkFileSize(image, MAX_IMAGE_SIZE, "Gambar");
            if (sizeError) return res.status(400).json({ status: 400, message: msg(isBulk, i, sizeError) });
        }

        const results = [];
        for (let i = 0; i < items.length; i++) {
            const name = String(items[i].name).trim();
            const description = String(items[i].description).trim();
            const estimatedMinutes = parseEstimatedMinutes(items[i].estimated_minutes);
            const image = images[i];

            const uploadResult = await uploadImage(image.tempFilePath, TRAINING_FOLDER);
            const created = await Training.create({
                admin_id: adminId,
                training_name: name,
                training_description: description,
                training_image: uploadResult.secure_url,
                training_image_id: uploadResult.public_id,
                estimated_minutes: estimatedMinutes,
            });

            results.push(created);
        }

        return res.status(201).json({
            status: 201,
            message: isBulk ? `${results.length} latihan berhasil dibuat.` : "Latihan baru berhasil dibuat.",
            data: isBulk ? results : results[0],
        });
    } catch (error) {
        console.error("Internal server 500 error!", error);
        return res.status(500).json({ status: 500, message: "Terjadi kesalahan pada server." });
    }
};

export const EdiTraining = async (req, res) => {
    let uploadResult = null;
    try {
        const trainingId = req.params.trainingId;
        const training = await Training.findOne({ where: { id: trainingId, admin_id: req.user.id } });
        if (!training) {
            return res.status(404).json({ status: 404, message: "Latihan tidak ditemukan." });
        }

        const { name, description, estimated_minutes } = req.body;
        const image = req.files?.image;

        let estimatedMinutes;
        if (estimated_minutes !== undefined) {
            estimatedMinutes = parseEstimatedMinutes(estimated_minutes);
            if (estimatedMinutes === null) {
                return res.status(400).json({ status: 400, message: ESTIMATED_MINUTES_ERROR });
            }
        }

        const allowedTypes = ["image/jpg", "image/jpeg", "image/png", "image/webp"];
        if (image && !allowedTypes.includes(image.mimetype)) {
            return res.status(400).json({ status: 400, message: `Tipe file ${image.mimetype} tidak didukung. Gunakan JPEG, JPG, PNG, atau WEBP.` });
        }

        const imageSizeError = checkFileSize(image, MAX_IMAGE_SIZE, "Gambar");
        if (imageSizeError) return res.status(400).json({ status: 400, message: imageSizeError });

        if (image) {
            uploadResult = await uploadImage(image.tempFilePath, TRAINING_FOLDER);
        }

        await Training.update(
            pickDefined({
                training_name: name !== undefined ? String(name).trim() : undefined,
                training_description: description !== undefined ? String(description).trim() : undefined,
                training_image: uploadResult?.secure_url,
                training_image_id: uploadResult?.public_id,
                estimated_minutes: estimatedMinutes,
            }),
            { where: { id: trainingId, admin_id: req.user.id } }
        );

        if (uploadResult && training.training_image_id) {
            await deleteFromCloudinary({ images: [training.training_image_id] });
        }

        return res.status(200).json({
            status: 200,
            message: "Latihan berhasil diperbarui.",
            data: {
                id: trainingId,
                training_name: name ?? training.training_name,
                training_description: description ?? training.training_description,
                training_image: uploadResult?.secure_url ?? training.training_image,
                estimated_minutes: estimatedMinutes ?? training.estimated_minutes,
            },
        });
    } catch (error) {
        console.error("Internal server 500 error!", error);
        if (uploadResult) await deleteFromCloudinary({ images: [uploadResult.public_id] });
        return res.status(500).json({ status: 500, message: "Terjadi kesalahan pada server." });
    }
};

export const DeleteTrainingById = async (req, res) => {
    try {
        const { isBulk, ids } = parseIds(req, "trainingId");
        if (ids.length === 0) {
            return res.status(400).json({ status: 400, message: "ID latihan wajib diisi." });
        }

        const trainings = await Training.findAll({ where: { id: { [Op.in]: ids }, admin_id: req.user.id } });
        if (trainings.length !== ids.length) {
            const found = new Set(trainings.map((s) => s.id));
            return res.status(404).json({
                status: 404,
                message: "Sebagian latihan tidak ditemukan.",
                missing: ids.filter((id) => !found.has(id)),
            });
        }

        const exercises = await Exercises.findAll({
            where: { training_id: { [Op.in]: ids } },
            attributes: ["exercise_image_id", "exercise_video_id"],
        });

        const images = [...trainings.map((s) => s.training_image_id), ...exercises.map((e) => e.exercise_image_id)];
        const videos = exercises.map((e) => e.exercise_video_id);

        try {
            await Training.destroy({ where: { id: { [Op.in]: ids }, admin_id: req.user.id } });
        } catch (err) {
            if (err.name === "SequelizeForeignKeyConstraintError") {
                return res.status(400).json({
                    status: 400,
                    message: "Latihan sedang digunakan pada jadwal jurnal kepelatihan dan tidak dapat dihapus.",
                });
            }
            throw err;
        }

        await deleteFromCloudinary({ images, videos });

        return res.status(200).json({
            status: 200,
            message: isBulk ? `${ids.length} latihan berhasil dihapus.` : "Latihan berhasil dihapus.",
        });
    } catch (error) {
        console.error("Internal server 500 error!", error);
        return res.status(500).json({ status: 500, message: "Terjadi kesalahan pada server." });
    }
};

// ============================
// GERAKAN (EXERCISES)
// ============================

export const GetExercises = async (req, res) => {
    try {
        const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
        const pageSize = Math.min(Math.max(parseInt(req.query.limit, 10) || 20, 1), 100);
        const search = typeof req.query.search === "string" ? req.query.search.trim() : "";
        const trainingId = typeof req.query.trainingId === "string" ? req.query.trainingId.trim() : "";

        const where = {
            admin_id: req.user.id,
            ...(trainingId ? { training_id: trainingId } : {}),
            ...(search ? { exercise_name: { [Op.like]: `%${search}%` } } : {}),
        };

        const { count, rows } = await Exercises.findAndCountAll({
            where,
            include: [{ model: Training, as: "training", attributes: ["id", "training_name"] }],
            order: [["createdAt", "DESC"]],
            limit: pageSize,
            offset: (page - 1) * pageSize,
        });

        return res.status(200).json({
            status: 200,
            message: "Berhasil mengambil daftar gerakan.",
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

export const AddExercises = async (req, res) => {
    const uploaded = { images: [], videos: [] };
    try {
        const adminId = req.user.id;
        const trainingId = req.params.trainingId ?? req.query.trainingId ?? req.body?.trainingId ?? req.body?.training_id;

        if (!trainingId) {
            return res.status(400).json({ status: 400, message: "Latihan target wajib dipilih." });
        }

        const training = await Training.findOne({ where: { id: trainingId, admin_id: adminId }, attributes: ["id"] });
        if (!training) {
            return res.status(404).json({ status: 404, message: "Latihan tidak ditemukan." });
        }

        const { isBulk, items } = parseItems(req.body);
        const imageMap = mapFilesToItems(req.files, "image", items.length);
        if (imageMap.error) return res.status(400).json({ status: 400, message: imageMap.error });
        const videoMap = mapFilesToItems(req.files, "video", items.length);
        if (videoMap.error) return res.status(400).json({ status: 400, message: videoMap.error });

        const images = imageMap.files;
        const videos = videoMap.files;

        const limitError = checkBulkLimits(items, [...images, ...videos]);
        if (limitError) return res.status(400).json({ status: 400, message: limitError });

        const allowedTypesImage = ["image/jpg", "image/jpeg", "image/png", "image/webp"];
        const allowedTypesVideo = ["video/mp4", "video/mov", "video/quicktime", "video/mkv", "video/x-matroska"];

        const measures = [];
        for (let i = 0; i < items.length; i++) {
            const { name, description } = items[i];
            const image = images[i];
            const video = videos[i];

            if (!name || !description) {
                return res.status(400).json({ status: 400, message: msg(isBulk, i, "Nama dan deskripsi gerakan wajib diisi.") });
            }

            const picked = pickMeasure(items[i]);
            if (picked.error) return res.status(400).json({ status: 400, message: msg(isBulk, i, picked.error) });
            measures[i] = fullMeasure(picked.values);

            if (image) {
                if (!allowedTypesImage.includes(image.mimetype)) {
                    return res.status(400).json({
                        status: 400,
                        message: msg(isBulk, i, `Tipe gambar ${image.mimetype} tidak didukung. Gunakan JPEG, JPG, PNG, atau WEBP.`),
                    });
                }
                const imageSizeError = checkFileSize(image, MAX_IMAGE_SIZE, "Gambar");
                if (imageSizeError) return res.status(400).json({ status: 400, message: msg(isBulk, i, imageSizeError) });
            }

            if (video) {
                if (!allowedTypesVideo.includes(video.mimetype)) {
                    return res.status(400).json({
                        status: 400,
                        message: msg(isBulk, i, `Tipe video ${video.mimetype} tidak didukung. Gunakan MP4, MOV, atau MKV.`),
                    });
                }
                const videoSizeError = checkFileSize(video, MAX_VIDEO_SIZE, "Video");
                if (videoSizeError) return res.status(400).json({ status: 400, message: msg(isBulk, i, videoSizeError) });
            }
        }

        const rows = [];
        for (let i = 0; i < items.length; i++) {
            const { name, description } = items[i];

            let imageResult = null;
            if (images[i]) {
                imageResult = await uploadImage(images[i].tempFilePath);
                if (imageResult?.public_id) uploaded.images.push(imageResult.public_id);
                assertUploaded(imageResult, "Gambar");
            }

            let videoResult = null;
            if (videos[i]) {
                videoResult = await uploadVideo(videos[i].tempFilePath);
                if (videoResult?.public_id) uploaded.videos.push(videoResult.public_id);
                assertUploaded(videoResult, "Video");
            }

            rows.push({
                admin_id: adminId,
                exercise_name: String(name).trim(),
                exercise_description: String(description).trim(),
                exercise_image: imageResult?.secure_url ?? null,
                exercise_image_id: imageResult?.public_id ?? null,
                exercise_video: videoResult?.secure_url ?? null,
                exercise_video_id: videoResult?.public_id ?? null,
                ...measures[i],
                training_id: trainingId,
            });
        }

        const created = await Exercises.bulkCreate(rows);

        return res.status(201).json({
            status: 201,
            message: isBulk ? `${created.length} gerakan berhasil dibuat.` : "Gerakan baru berhasil dibuat.",
            data: isBulk ? created : created[0],
        });
    } catch (error) {
        console.error("Internal server 500 error!", error);
        await deleteFromCloudinary(uploaded);
        return res.status(500).json({ status: 500, message: "Terjadi kesalahan pada server." });
    }
};

export const EditExercise = async (req, res) => {
    let uploadResultImage = null;
    let uploadResultVideo = null;
    try {
        const exerciseId = req.params.exerciseId;
        const exercise = await Exercises.findOne({ where: { id: exerciseId, admin_id: req.user.id } });
        if (!exercise) {
            return res.status(404).json({ status: 404, message: "Gerakan tidak ditemukan." });
        }

        const { name, description } = req.body;
        const image = req.files?.image;
        const video = req.files?.video;

        const isTrue = (v) => v === true || v === "true";
        const removeImage = !image && isTrue(req.body.remove_image);
        const removeVideo = !video && isTrue(req.body.remove_video);

        const picked = pickMeasure(req.body);
        if (picked.error) return res.status(400).json({ status: 400, message: picked.error });
        const measure = fullMeasure(picked.values);

        const allowedTypesImage = ["image/jpg", "image/jpeg", "image/png", "image/webp"];
        const allowedTypesVideo = ["video/mp4", "video/mov", "video/quicktime", "video/mkv", "video/x-matroska"];

        if (image) {
            if (!allowedTypesImage.includes(image.mimetype)) {
                return res.status(400).json({ status: 400, message: `Tipe gambar ${image.mimetype} tidak didukung.` });
            }
            const imageSizeError = checkFileSize(image, MAX_IMAGE_SIZE, "Gambar");
            if (imageSizeError) return res.status(400).json({ status: 400, message: imageSizeError });
        }

        if (video) {
            if (!allowedTypesVideo.includes(video.mimetype)) {
                return res.status(400).json({ status: 400, message: `Tipe video ${video.mimetype} tidak didukung.` });
            }
            const videoSizeError = checkFileSize(video, MAX_VIDEO_SIZE, "Video");
            if (videoSizeError) return res.status(400).json({ status: 400, message: videoSizeError });
        }

        if (image) {
            uploadResultImage = await uploadImage(image.tempFilePath);
            assertUploaded(uploadResultImage, "Gambar");
        }
        if (video) {
            uploadResultVideo = await uploadVideo(video.tempFilePath);
            assertUploaded(uploadResultVideo, "Video");
        }

        const imageChange = uploadResultImage
            ? { exercise_image: uploadResultImage.secure_url, exercise_image_id: uploadResultImage.public_id }
            : removeImage
              ? { exercise_image: null, exercise_image_id: null }
              : {};
        const videoChange = uploadResultVideo
            ? { exercise_video: uploadResultVideo.secure_url, exercise_video_id: uploadResultVideo.public_id }
            : removeVideo
              ? { exercise_video: null, exercise_video_id: null }
              : {};

        await Exercises.update(
            {
                ...pickDefined({
                    exercise_name: name !== undefined ? String(name).trim() : undefined,
                    exercise_description: description !== undefined ? String(description).trim() : undefined,
                }),
                ...imageChange,
                ...videoChange,
                ...measure,
            },
            { where: { id: exerciseId } }
        );

        await deleteFromCloudinary({
            images: uploadResultImage || removeImage ? [exercise.exercise_image_id] : [],
            videos: uploadResultVideo || removeVideo ? [exercise.exercise_video_id] : [],
        });

        return res.status(200).json({
            status: 200,
            message: "Gerakan berhasil diperbarui.",
            data: {
                id: exerciseId,
                exercise_name: name ?? exercise.exercise_name,
                exercise_description: description ?? exercise.exercise_description,
                exercise_image: "exercise_image" in imageChange ? imageChange.exercise_image : exercise.exercise_image,
                exercise_video: "exercise_video" in videoChange ? videoChange.exercise_video : exercise.exercise_video,
                ...measure,
            },
        });
    } catch (error) {
        console.error("Internal server 500 error!", error);
        await deleteFromCloudinary({
            images: uploadResultImage?.public_id ? [uploadResultImage.public_id] : [],
            videos: uploadResultVideo?.public_id ? [uploadResultVideo.public_id] : [],
        });
        return res.status(500).json({ status: 500, message: "Terjadi kesalahan pada server." });
    }
};

export const DeleteExerciseById = async (req, res) => {
    try {
        const { isBulk, ids } = parseIds(req, "exerciseId");
        if (ids.length === 0) {
            return res.status(400).json({ status: 400, message: "ID gerakan wajib diisi." });
        }

        const exercises = await Exercises.findAll({ where: { id: { [Op.in]: ids }, admin_id: req.user.id } });
        if (exercises.length !== ids.length) {
            const found = new Set(exercises.map((e) => e.id));
            return res.status(404).json({
                status: 404,
                message: "Sebagian gerakan tidak ditemukan.",
                missing: ids.filter((id) => !found.has(id)),
            });
        }

        const images = exercises.map((e) => e.exercise_image_id);
        const videos = exercises.map((e) => e.exercise_video_id);

        await Exercises.destroy({ where: { id: { [Op.in]: ids }, admin_id: req.user.id } });
        await deleteFromCloudinary({ images, videos });

        return res.status(200).json({
            status: 200,
            message: isBulk ? `${ids.length} gerakan berhasil dihapus.` : "Gerakan berhasil dihapus.",
        });
    } catch (error) {
        console.error("Internal server 500 error!", error);
        return res.status(500).json({ status: 500, message: "Terjadi kesalahan pada server." });
    }
};

// ============================
// DASHBOARD
// ============================

export const GetDashboard = async (req, res) => {
    try {
        const adminId = req.user.id;
        const weekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

        const [
            classes,
            tandingClasses,
            seniClasses,
            programs,
            publishedPrograms,
            trainings,
            exercises,
            users,
            activeUsers,
            newUsersCount,
            pendingReviews,
        ] = await Promise.all([
            Class.count({ where: { admin_id: adminId } }),
            Class.count({ where: { admin_id: adminId, class_type: "Tanding" } }),
            Class.count({ where: { admin_id: adminId, class_type: "Seni" } }),
            TrainingProgram.count({ where: { admin_id: adminId } }),
            TrainingProgram.count({ where: { admin_id: adminId, status: "Published" } }),
            Training.count({ where: { admin_id: adminId } }),
            Exercises.count({ where: { admin_id: adminId } }),
            User.count({ where: { role: "User" } }),
            User.count({ where: { role: "User", activation_status: "Active" } }),
            User.count({ where: { role: "User", createdAt: { [Op.gte]: weekAgo } } }),
            UserCompletedTraining.count({ where: { admin_id: adminId, review_status: "Pending" } }),
        ]);

        const newUsers = await User.findAll({
            where: { role: "User" },
            attributes: ["id", "username", "image", "activation_status", "createdAt"],
            include: [{ model: Email, as: "email", attributes: ["email"] }],
            order: [["createdAt", "DESC"]],
            limit: 5,
        });

        const started = await UserCompletedTraining.findAll({
            where: { admin_id: adminId },
            attributes: ["training_id", [fn("COUNT", fn("DISTINCT", col("user_id"))), "starters"]],
            group: ["training_id"],
            order: [[fn("COUNT", fn("DISTINCT", col("user_id"))), "DESC"]],
            limit: 4,
            raw: true,
        });

        let popularTrainings = [];
        if (started.length) {
            const trainingRows = await Training.findAll({
                where: { id: { [Op.in]: started.map((s) => s.training_id) }, admin_id: adminId },
                attributes: ["id", "training_name", "training_image", "estimated_minutes"],
            });
            const trainingMap = new Map(trainingRows.map((t) => [t.id, t]));
            popularTrainings = started
                .filter((r) => trainingMap.has(r.training_id))
                .map((r) => {
                    const t = trainingMap.get(r.training_id);
                    return {
                        id: t.id,
                        name: t.training_name,
                        image: t.training_image,
                        estimated_minutes: t.estimated_minutes,
                        users: Number(r.starters),
                    };
                });
        }

        const recentCompleted = await UserCompletedTraining.findAll({
            where: { admin_id: adminId },
            attributes: [
                "id",
                "user_id",
                "training_id",
                "training_name",
                "proof_image_url",
                "proof_video_url",
                "review_status",
                "createdAt",
            ],
            order: [["createdAt", "DESC"]],
            limit: 5,
            raw: true,
        });

        const reviewerUserIds = [...new Set(recentCompleted.map((r) => r.user_id))];
        const reviewerUsers = reviewerUserIds.length
            ? await User.findAll({
                  where: { id: { [Op.in]: reviewerUserIds }, role: "User" },
                  attributes: ["id", "username", "image"],
                  raw: true,
              })
            : [];
        const reviewerMap = new Map(reviewerUsers.map((u) => [u.id, u]));

        return res.status(200).json({
            status: 200,
            message: "Berhasil mengambil ringkasan dashboard.",
            data: {
                totals: {
                    classes,
                    tandingClasses,
                    seniClasses,
                    programs,
                    publishedPrograms,
                    trainings,
                    exercises,
                    users,
                    activeUsers,
                    pendingReviews,
                },
                newUsersCount,
                classComposition: {
                    Tanding: tandingClasses,
                    Seni: seniClasses,
                },
                newUsers: newUsers.map((u) => ({
                    id: u.id,
                    username: u.username,
                    image: u.image,
                    email: u.email?.email ?? null,
                    activation_status: u.activation_status,
                    createdAt: u.createdAt,
                })),
                popularTrainings,
                recentSubmissions: recentCompleted.map((r) => ({
                    id: r.id,
                    userId: r.user_id,
                    username: reviewerMap.get(r.user_id)?.username ?? "Atlet",
                    userImage: reviewerMap.get(r.user_id)?.image ?? null,
                    trainingId: r.training_id,
                    trainingName: r.training_name,
                    hasProof: Boolean(r.proof_image_url || r.proof_video_url),
                    reviewStatus: r.review_status ?? "Pending",
                    completedAt: r.createdAt,
                })),
            },
        });
    } catch (error) {
        console.error("Internal server 500 error!", error);
        return res.status(500).json({ status: 500, message: "Terjadi kesalahan pada server." });
    }
};

// ============================
// PENGGUNA (REGISTER & TRACKING)
// ============================

const escapeLike = (s) => s.replace(/[\\%_]/g, "\\$&");

const USER_SORTS = {
    newest: [["createdAt", "DESC"]],
    oldest: [["createdAt", "ASC"]],
    name: [["username", "ASC"]],
    active: [[literal("completedCount"), "DESC"], ["createdAt", "DESC"]],
};

export const CreateUser = async (req, res) => {
    try {
        const { isBulk, items } = parseItems(req.body);
        const normalizedItems = [];
        const emailsInReq = new Set();

        for (let i = 0; i < items.length; i++) {
            const name = String(items[i]?.name ?? items[i]?.username ?? "").trim();
            const email = String(items[i]?.email ?? "").trim().toLowerCase();

            if (!name) {
                return res.status(400).json({ status: 400, message: msg(isBulk, i, "Nama pengguna wajib diisi.") });
            }
            if (!email || !EMAIL_RE.test(email) || email.length > 254) {
                return res.status(400).json({ status: 400, message: msg(isBulk, i, "Format email tidak valid.") });
            }
            if (emailsInReq.has(email)) {
                return res.status(400).json({ status: 400, message: msg(isBulk, i, `Email "${email}" ganda dalam permintaan yang sama.`) });
            }
            emailsInReq.add(email);

            const existingEmail = await Email.findOne({ where: sqlWhere(fn("lower", col("email")), email) });
            if (existingEmail) {
                return res.status(400).json({ status: 400, message: msg(isBulk, i, `Email "${email}" sudah terdaftar.`) });
            }
            normalizedItems.push({ name, email });
        }

        const createdUsers = await db.transaction(async (t) => {
            const out = [];
            for (const item of normalizedItems) {
                const user = await User.create(
                    {
                        id: crypto.randomUUID(),
                        username: item.name,
                        role: "User",
                        activation_status: "Active",
                        registered_by: req.user.id,
                        image: null,
                    },
                    { transaction: t }
                );
                await Email.create({ email: item.email, uid: user.id }, { transaction: t });
                await Token.create({ refreshToken: null, uid: user.id }, { transaction: t });
                out.push({
                    id: user.id,
                    username: user.username,
                    email: item.email,
                    role: user.role,
                    activation_status: user.activation_status,
                    createdAt: user.createdAt,
                });
            }
            return out;
        });

        return res.status(201).json({
            status: 201,
            message: isBulk ? `${createdUsers.length} pengguna berhasil didaftarkan.` : "Pengguna berhasil didaftarkan dan langsung aktif.",
            data: isBulk ? createdUsers : createdUsers[0],
        });
    } catch (error) {
        console.error("Internal server 500 error!", error);
        return res.status(500).json({ status: 500, message: "Terjadi kesalahan pada server." });
    }
};

export const UpdateUserStatus = async (req, res) => {
    try {
        const { userId } = req.params;
        const status = req.body?.activation_status ?? req.body?.status;
        if (!["Active", "Inactive"].includes(status)) {
            return res.status(400).json({ status: 400, message: "Status aktivasi harus Active atau Inactive." });
        }

        const user = await User.findOne({ where: { id: userId, role: "User" } });
        if (!user) {
            return res.status(404).json({ status: 404, message: "Pengguna tidak ditemukan." });
        }

        await user.update({ activation_status: status });
        if (status === "Inactive") {
            await Token.update({ refreshToken: null }, { where: { uid: userId } });
        }

        return res.status(200).json({
            status: 200,
            message: status === "Active" ? "Akun pengguna berhasil diaktifkan." : "Akun pengguna berhasil dinonaktifkan.",
            data: { id: user.id, activation_status: user.activation_status },
        });
    } catch (error) {
        console.error("Internal server 500 error!", error);
        return res.status(500).json({ status: 500, message: "Terjadi kesalahan pada server." });
    }
};

const getOtherCoachSharedUserSet = async (userIds, currentAdminId) => {
    if (!Array.isArray(userIds) || userIds.length === 0) return new Set();
    const [otherClasses, otherPrograms, otherCompletions, otherRegistered] = await Promise.all([
        ClassMember.findAll({
            where: { user_id: { [Op.in]: userIds } },
            include: [{ model: Class, as: "class", attributes: [], where: { admin_id: { [Op.ne]: currentAdminId } } }],
            attributes: ["user_id"],
            raw: true,
        }),
        ProgramEnrollment.findAll({
            where: { user_id: { [Op.in]: userIds } },
            include: [{ model: TrainingProgram, as: "program", attributes: [], where: { admin_id: { [Op.ne]: currentAdminId } } }],
            attributes: ["user_id"],
            raw: true,
        }),
        UserCompletedTraining.findAll({
            where: {
                user_id: { [Op.in]: userIds },
                admin_id: { [Op.and]: [{ [Op.ne]: null }, { [Op.ne]: currentAdminId }] },
            },
            attributes: ["user_id"],
            raw: true,
        }),
        User.findAll({
            where: {
                id: { [Op.in]: userIds },
                registered_by: { [Op.and]: [{ [Op.ne]: null }, { [Op.ne]: currentAdminId }] },
            },
            attributes: ["id"],
            raw: true,
        }),
    ]);
    return new Set([
        ...otherClasses.map((r) => r.user_id),
        ...otherPrograms.map((r) => r.user_id),
        ...otherCompletions.map((r) => r.user_id),
        ...otherRegistered.map((r) => r.id),
    ]);
};

export const UpdateUserByAdmin = async (req, res) => {
    try {
        const { userId } = req.params;
        const user = await User.findOne({ where: { id: userId, role: "User" } });
        if (!user) {
            return res.status(404).json({ status: 404, message: "Pengguna tidak ditemukan." });
        }

        const name = req.body?.name ?? req.body?.username;
        const email = req.body?.email ? String(req.body.email).trim().toLowerCase() : undefined;

        if (name !== undefined && !String(name).trim()) {
            return res.status(400).json({ status: 400, message: "Nama pengguna tidak boleh kosong." });
        }
        let shouldUpdateEmail = false;
        if (email !== undefined) {
            if (!EMAIL_RE.test(email) || email.length > 254) {
                return res.status(400).json({ status: 400, message: "Format email tidak valid." });
            }
            const currentEmailRow = await Email.findOne({ where: { uid: userId }, attributes: ["email"], raw: true });
            const currentEmail = currentEmailRow?.email ? String(currentEmailRow.email).trim().toLowerCase() : "";
            shouldUpdateEmail = currentEmail !== email;
            if (shouldUpdateEmail) {
                const sharedSet = await getOtherCoachSharedUserSet([userId], req.user.id);
                if (sharedSet.has(userId)) {
                    return res.status(409).json({
                        status: 409,
                        message: "Email login atlet ini tidak dapat diubah karena akun juga terhubung dengan pelatih lain.",
                    });
                }
                const existing = await Email.findOne({
                    where: { uid: { [Op.ne]: userId }, [Op.and]: [sqlWhere(fn("lower", col("email")), email)] },
                });
                if (existing) {
                    return res.status(400).json({ status: 400, message: "Email sudah digunakan pengguna lain." });
                }
            }
        }

        await db.transaction(async (t) => {
            if (name !== undefined) {
                await user.update({ username: String(name).trim() }, { transaction: t });
            }
            if (shouldUpdateEmail) {
                await Email.update({ email }, { where: { uid: userId }, transaction: t });
            }
        });

        return res.status(200).json({
            status: 200,
            message: "Data pengguna berhasil diperbarui.",
        });
    } catch (error) {
        console.error("Internal server 500 error!", error);
        return res.status(500).json({ status: 500, message: "Terjadi kesalahan pada server." });
    }
};

export const DeleteUserByAdmin = async (req, res) => {
    try {
        const { userId } = req.params;
        const user = await User.findOne({ where: { id: userId, role: "User" } });
        if (!user) {
            return res.status(404).json({ status: 404, message: "Pengguna tidak ditemukan." });
        }

        const sharedSet = await getOtherCoachSharedUserSet([userId], req.user.id);
        if (sharedSet.has(userId)) {
            return res.status(409).json({
                status: 409,
                message:
                    "Atlet ini terhubung dengan pelatih lain sehingga tidak dapat dihapus permanen. Gunakan aksi 'Keluarkan dari Binaan Saya' untuk melepas atlet dari kelas dan jurnal Anda.",
            });
        }

        const oldImg = user.user_image_id;
        const completedProofs = await UserCompletedTraining.findAll({
            where: { user_id: userId },
            attributes: ["proof_image_id", "proof_video_id"],
            raw: true,
        });
        await user.destroy();
        const proofImages = completedProofs.map((p) => p.proof_image_id).filter(Boolean);
        const proofVideos = completedProofs.map((p) => p.proof_video_id).filter(Boolean);
        if (oldImg || proofImages.length || proofVideos.length) {
            await deleteFromCloudinary({
                images: [oldImg, ...proofImages].filter(Boolean),
                videos: proofVideos,
            });
        }
        return res.status(200).json({ status: 200, message: "Pengguna berhasil dihapus." });
    } catch (error) {
        console.error("Internal server 500 error!", error);
        return res.status(500).json({ status: 500, message: "Terjadi kesalahan pada server." });
    }
};

export const DetachUserFromCoach = async (req, res) => {
    try {
        const { userId } = req.params;
        const adminId = req.user.id;
        const user = await User.findOne({ where: { id: userId, role: "User" }, attributes: ["id", "username"], raw: true });
        if (!user) {
            return res.status(404).json({ status: 404, message: "Pengguna tidak ditemukan." });
        }

        const [myClasses, myPrograms] = await Promise.all([
            Class.findAll({ where: { admin_id: adminId }, attributes: ["id"], raw: true }),
            TrainingProgram.findAll({ where: { admin_id: adminId }, attributes: ["id"], raw: true }),
        ]);
        const myClassIds = myClasses.map((c) => c.id);
        const myProgramIds = myPrograms.map((p) => p.id);

        let removedClasses = 0;
        let removedPrograms = 0;
        await db.transaction(async (t) => {
            if (myClassIds.length) {
                removedClasses = await ClassMember.destroy({
                    where: { user_id: userId, class_id: { [Op.in]: myClassIds } },
                    transaction: t,
                });
            }
            if (myProgramIds.length) {
                removedPrograms = await ProgramEnrollment.destroy({
                    where: { user_id: userId, program_id: { [Op.in]: myProgramIds } },
                    transaction: t,
                });
                await SessionAttendance.destroy({
                    where: { user_id: userId, program_id: { [Op.in]: myProgramIds } },
                    transaction: t,
                });
            }
        });

        return res.status(200).json({
            status: 200,
            message: `${user.username} berhasil dikeluarkan dari ${removedClasses} kelas dan ${removedPrograms} jurnal binaan Anda.`,
            removedClasses,
            removedPrograms,
        });
    } catch (error) {
        console.error("DetachUserFromCoach error!", error);
        return res.status(500).json({ status: 500, message: "Terjadi kesalahan pada server." });
    }
};

export const GetUsers = async (req, res) => {
    try {
        const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
        const pageSize = Math.min(Math.max(parseInt(req.query.limit, 10) || 10, 1), 100);
        const search = typeof req.query.search === "string" ? req.query.search.trim() : "";
        const sort = USER_SORTS[req.query.sort] ? req.query.sort : "newest";
        const status = ["Active", "Inactive"].includes(req.query.status) ? req.query.status : null;

        const where = {
            role: "User",
            ...(status ? { activation_status: status } : {}),
        };

        if (search) {
            const like = `%${escapeLike(search)}%`;
            const emailMatches = await Email.findAll({ where: { email: { [Op.like]: like } }, attributes: ["uid"], raw: true });
            where[Op.or] = [
                { username: { [Op.like]: like } },
                ...(emailMatches.length ? [{ id: { [Op.in]: emailMatches.map((e) => e.uid) } }] : []),
            ];
        }

        const escapedAdminId = db.escape(req.user.id);
        const { count, rows } = await User.findAndCountAll({
            where,
            attributes: [
                "id",
                "username",
                "image",
                "activation_status",
                "createdAt",
                [
                    literal(
                        `(SELECT COUNT(*) FROM user_completed_training WHERE user_completed_training.user_id = users.id AND user_completed_training.admin_id = ${escapedAdminId})`
                    ),
                    "completedCount",
                ],
            ],
            order: USER_SORTS[sort],
            limit: pageSize,
            offset: (page - 1) * pageSize,
        });

        const userIds = rows.map((u) => u.id);
        const [emails, memberships] = userIds.length
            ? await Promise.all([
                  Email.findAll({ where: { uid: { [Op.in]: userIds } }, attributes: ["uid", "email"], raw: true }),
                  ClassMember.findAll({
                      where: { user_id: { [Op.in]: userIds } },
                      include: [
                          {
                              model: Class,
                              as: "class",
                              attributes: ["id", "class_name", "class_type"],
                              where: { admin_id: req.user.id },
                          },
                          { model: AgeGroup, as: "age_group", attributes: ["id", "age_group_name"] },
                          { model: WeightClass, as: "weight_class", attributes: ["id", "weight_class_name", "min_weight_kg", "max_weight_kg"] },
                          { model: SeniCategory, as: "seni_category", attributes: ["id", "category_name"] },
                      ],
                  }),
              ])
            : [[], []];

        const emailMap = new Map(emails.map((e) => [e.uid, e.email]));
        const classesByUser = new Map();
        for (const m of memberships) {
            if (!classesByUser.has(m.user_id)) classesByUser.set(m.user_id, []);
            classesByUser.get(m.user_id).push({
                class_id: m.class_id,
                class_name: m.class?.class_name ?? null,
                class_type: m.class?.class_type ?? null,
                age_group_id: m.age_group_id,
                age_group_name: m.age_group?.age_group_name ?? null,
                weight_class_id: m.weight_class_id ?? null,
                weight_class_name: m.weight_class?.weight_class_name ?? null,
                min_weight_kg: m.weight_class ? Number(m.weight_class.min_weight_kg) : null,
                max_weight_kg: m.weight_class ? Number(m.weight_class.max_weight_kg) : null,
                seni_category_id: m.seni_category_id ?? null,
                seni_category_name: m.seni_category?.category_name ?? null,
            });
        }

        const sharedUserSet = await getOtherCoachSharedUserSet(userIds, req.user.id);

        return res.status(200).json({
            status: 200,
            message: "Berhasil mengambil daftar pengguna.",
            data: rows.map((u) => ({
                id: u.id,
                username: u.username,
                image: u.image,
                email: emailMap.get(u.id) ?? null,
                activation_status: u.activation_status,
                sharedWithOtherCoach: sharedUserSet.has(u.id),
                classes: classesByUser.get(u.id) ?? [],
                completedCount: Number(u.get("completedCount")),
                createdAt: u.createdAt,
            })),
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

export const GetUserById = async (req, res) => {
    try {
        const { userId } = req.params;
        const programId = typeof req.query.programId === "string" ? req.query.programId.trim() : null;
        const dateRange = parseDateRange(req.query.startDate, req.query.endDate);
        if (dateRange.error) return res.status(400).json({ status: 400, message: dateRange.error });

        const user = await User.findOne({
            where: { id: userId, role: "User" },
            attributes: ["id", "username", "image", "activation_status", "createdAt"],
        });
        if (!user) {
            return res.status(404).json({ status: 404, message: "Pengguna tidak ditemukan." });
        }

        const [email, stats, memberships, enrollments, sharedSet] = await Promise.all([
            Email.findOne({ where: { uid: userId }, attributes: ["email"] }),
            getUserStats(userId, 8, req.user.id, dateRange, programId),
            ClassMember.findAll({
                where: { user_id: userId },
                include: [
                    {
                        model: Class,
                        as: "class",
                        attributes: ["id", "class_name", "class_type"],
                        where: { admin_id: req.user.id },
                    },
                    { model: AgeGroup, as: "age_group", attributes: ["id", "age_group_name"] },
                    { model: WeightClass, as: "weight_class", attributes: ["id", "weight_class_name", "min_weight_kg", "max_weight_kg"] },
                    { model: SeniCategory, as: "seni_category", attributes: ["id", "category_name"] },
                ],
            }),
            ProgramEnrollment.findAll({
                where: { user_id: userId },
                include: [
                    {
                        model: TrainingProgram,
                        as: "program",
                        attributes: ["id", "program_name", "period_type", "status", "start_date", "end_date"],
                        where: { admin_id: req.user.id },
                    },
                ],
            }),
            getOtherCoachSharedUserSet([userId], req.user.id),
        ]);

        return res.status(200).json({
            status: 200,
            message: "Berhasil mengambil data pelacakan pengguna.",
            data: {
                user: {
                    id: user.id,
                    username: user.username,
                    image: user.image,
                    email: email?.email ?? null,
                    activation_status: user.activation_status,
                    sharedWithOtherCoach: sharedSet.has(userId),
                    createdAt: user.createdAt,
                },
                classes: memberships.map((m) => ({
                    id: m.id,
                    class_id: m.class_id,
                    class_name: m.class?.class_name ?? null,
                    class_type: m.class?.class_type ?? null,
                    age_group_id: m.age_group_id,
                    age_group_name: m.age_group?.age_group_name ?? null,
                    weight_class_id: m.weight_class_id ?? null,
                    weight_class_name: m.weight_class?.weight_class_name ?? null,
                    min_weight_kg: m.weight_class ? Number(m.weight_class.min_weight_kg) : null,
                    max_weight_kg: m.weight_class ? Number(m.weight_class.max_weight_kg) : null,
                    seni_category_id: m.seni_category_id ?? null,
                    seni_category_name: m.seni_category?.category_name ?? null,
                })),
                programs: enrollments.map((e) => ({
                    id: e.id,
                    program_id: e.program_id,
                    status: e.status,
                    program_name: e.program?.program_name ?? null,
                    period_type: e.program?.period_type ?? null,
                    program_status: e.program?.status ?? null,
                    start_date: e.program?.start_date ?? null,
                    end_date: e.program?.end_date ?? null,
                })),
                stats,
            },
        });
    } catch (error) {
        console.error("Internal server 500 error!", error);
        return res.status(500).json({ status: 500, message: "Terjadi kesalahan pada server." });
    }
};

export const GetUserCompletedTrainings = async (req, res) => {
    try {
        const { userId } = req.params;
        const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
        const pageSize = Math.min(Math.max(parseInt(req.query.limit, 10) || 10, 1), 50);
        const search = typeof req.query.search === "string" ? req.query.search.trim() : "";
        const programId = typeof req.query.programId === "string" ? req.query.programId.trim() : null;
        const direction = req.query.sort === "oldest" ? "ASC" : "DESC";
        const dateRange = parseDateRange(req.query.startDate, req.query.endDate);
        if (dateRange.error) return res.status(400).json({ status: 400, message: dateRange.error });

        const user = await User.findOne({ where: { id: userId, role: "User" }, attributes: ["id"] });
        if (!user) return res.status(404).json({ status: 404, message: "Pengguna tidak ditemukan." });

        const where = {
            user_id: userId,
            admin_id: req.user.id,
            ...(programId ? { program_id: programId } : {}),
        };
        if (dateRange.active) {
            where.createdAt = { [Op.between]: [dateRange.startDateObj, dateRange.endDateObj] };
        }
        if (search) {
            where.training_name = { [Op.like]: `%${escapeLike(search)}%` };
        }

        const { count, rows } = await UserCompletedTraining.findAndCountAll({
            where,
            attributes: [
                "id",
                "training_id",
                "training_name",
                "training_image",
                "program_id",
                "program_schedule_id",
                "duration_seconds",
                "proof_image_url",
                "proof_video_url",
                "review_status",
                "coach_feedback",
                "athlete_notes",
                "reviewed_at",
                "createdAt",
            ],
            order: [["createdAt", direction], ["id", direction]],
            limit: pageSize,
            offset: (page - 1) * pageSize,
            raw: true,
        });

        const minutes = await minutesForRows(rows);
        const trainingIds = [...new Set(rows.map((r) => r.training_id))];
        const programIds = [...new Set(rows.map((r) => r.program_id).filter(Boolean))];

        const [trainingRows, programRows] = await Promise.all([
            trainingIds.length
                ? Training.findAll({ where: { id: { [Op.in]: trainingIds } }, attributes: ["id", "estimated_minutes"], raw: true })
                : [],
            programIds.length
                ? TrainingProgram.findAll({ where: { id: { [Op.in]: programIds } }, attributes: ["id", "program_name"], raw: true })
                : [],
        ]);
        const estimatedMap = new Map(trainingRows.map((t) => [t.id, t.estimated_minutes]));
        const programMap = new Map(programRows.map((p) => [p.id, p.program_name]));

        return res.status(200).json({
            status: 200,
            message: "Berhasil mengambil riwayat latihan pengguna.",
            data: rows.map((r, i) => ({
                id: r.id,
                trainingId: r.training_id,
                trainingName: r.training_name,
                image: r.training_image,
                programId: r.program_id,
                programName: r.program_id ? programMap.get(r.program_id) ?? null : null,
                minutes: minutes[i].minutes,
                estimated: minutes[i].estimated,
                estimatedMinutes: estimatedMap.get(r.training_id) ?? null,
                proofImageUrl: r.proof_image_url ?? null,
                proofVideoUrl: r.proof_video_url ?? null,
                reviewStatus: r.review_status ?? "Pending",
                coachFeedback: r.coach_feedback ?? null,
                athleteNotes: r.athlete_notes ?? null,
                reviewedAt: r.reviewed_at ?? null,
                completedAt: r.createdAt,
            })),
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

// ============================
// PEMERIKSAAN & UMPAN BALIK JURNAL LATIHAN
// ============================

const REVIEW_STATUSES = ["Pending", "Approved", "NeedsRevision"];

export const GetJournalSubmissions = async (req, res) => {
    try {
        const adminId = req.user.id;
        const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
        const pageSize = Math.min(Math.max(parseInt(req.query.limit, 10) || 15, 1), 50);
        const status = REVIEW_STATUSES.includes(req.query.status) ? req.query.status : null;
        const search = typeof req.query.search === "string" ? req.query.search.trim() : "";
        const withProofOnly = req.query.withProofOnly === "true";

        const baseWhere = { admin_id: adminId };

        const listWhere = {
            ...baseWhere,
            ...(status ? { review_status: status } : {}),
            ...(withProofOnly
                ? {
                      [Op.or]: [
                          { proof_image_url: { [Op.ne]: null } },
                          { proof_video_url: { [Op.ne]: null } },
                      ],
                  }
                : {}),
        };

        if (search) {
            const pattern = `%${escapeLike(search)}%`;
            const matchingUsers = await User.findAll({
                where: { role: "User", username: { [Op.like]: pattern } },
                attributes: ["id"],
                raw: true,
            });
            const searchOr = [{ training_name: { [Op.like]: pattern } }];
            if (matchingUsers.length) searchOr.push({ user_id: { [Op.in]: matchingUsers.map((u) => u.id) } });
            listWhere[Op.and] = [{ [Op.or]: searchOr }];
        }

        const [{ count, rows }, pendingCount, approvedCount, revisionCount] = await Promise.all([
            UserCompletedTraining.findAndCountAll({
                where: listWhere,
                attributes: [
                    "id",
                    "user_id",
                    "training_id",
                    "training_name",
                    "training_image",
                    "program_id",
                    "program_schedule_id",
                    "duration_seconds",
                    "proof_image_url",
                    "proof_video_url",
                    "review_status",
                    "coach_feedback",
                    "athlete_notes",
                    "reviewed_at",
                    "createdAt",
                ],
                order: [
                    ["createdAt", "DESC"],
                    ["id", "DESC"],
                ],
                limit: pageSize,
                offset: (page - 1) * pageSize,
                raw: true,
            }),
            UserCompletedTraining.count({ where: { ...baseWhere, review_status: "Pending" } }),
            UserCompletedTraining.count({ where: { ...baseWhere, review_status: "Approved" } }),
            UserCompletedTraining.count({ where: { ...baseWhere, review_status: "NeedsRevision" } }),
        ]);

        const athleteIds = [...new Set(rows.map((r) => r.user_id))];
        const [minutes, athleteRows] = await Promise.all([
            minutesForRows(rows),
            athleteIds.length
                ? User.findAll({ where: { id: { [Op.in]: athleteIds } }, attributes: ["id", "username", "image"], raw: true })
                : [],
        ]);
        const athleteMap = new Map(athleteRows.map((a) => [a.id, a]));
        const programIds = [...new Set(rows.map((r) => r.program_id).filter(Boolean))];
        const programRows = programIds.length
            ? await TrainingProgram.findAll({
                  where: { id: { [Op.in]: programIds }, admin_id: adminId },
                  attributes: ["id", "program_name"],
                  raw: true,
              })
            : [];
        const programMap = new Map(programRows.map((p) => [p.id, p.program_name]));

        return res.status(200).json({
            status: 200,
            message: "Berhasil mengambil daftar setoran latihan atlet.",
            data: rows.map((r, i) => {
                const athlete = athleteMap.get(r.user_id);
                return {
                    id: r.id,
                    userId: r.user_id,
                    username: athlete?.username ?? "Atlet",
                    userImage: athlete?.image ?? null,
                    trainingId: r.training_id,
                    trainingName: r.training_name,
                    image: r.training_image,
                    programId: r.program_id,
                    programName: r.program_id ? programMap.get(r.program_id) ?? null : null,
                    minutes: minutes[i].minutes,
                    estimated: minutes[i].estimated,
                    proofImageUrl: r.proof_image_url ?? null,
                    proofVideoUrl: r.proof_video_url ?? null,
                    reviewStatus: r.review_status ?? "Pending",
                    coachFeedback: r.coach_feedback ?? null,
                    athleteNotes: r.athlete_notes ?? null,
                    reviewedAt: r.reviewed_at ?? null,
                    completedAt: r.createdAt,
                };
            }),
            summary: {
                pending: pendingCount,
                approved: approvedCount,
                needsRevision: revisionCount,
            },
            pagination: {
                page,
                limit: pageSize,
                totalItems: count,
                totalPages: Math.max(Math.ceil(count / pageSize), 1),
            },
        });
    } catch (error) {
        console.error("GetJournalSubmissions error!", error);
        return res.status(500).json({ status: 500, message: "Terjadi kesalahan pada server." });
    }
};

export const ReviewCompletedTraining = async (req, res) => {
    try {
        const adminId = req.user.id;
        const completedId = Number(req.params.completedId);
        if (!Number.isInteger(completedId) || completedId <= 0) {
            return res.status(400).json({ status: 400, message: "ID riwayat latihan tidak valid." });
        }

        const reviewStatus = String(req.body?.review_status ?? "").trim();
        if (!REVIEW_STATUSES.includes(reviewStatus)) {
            return res.status(400).json({
                status: 400,
                message: "Status pemeriksaan harus Pending, Approved, atau NeedsRevision.",
            });
        }

        const rawFeedback = req.body?.coach_feedback;
        const coachFeedback =
            typeof rawFeedback === "string" && rawFeedback.trim()
                ? rawFeedback.trim().slice(0, 1000)
                : null;

        const row = await UserCompletedTraining.findByPk(completedId);
        if (!row) {
            return res.status(404).json({ status: 404, message: "Riwayat latihan tidak ditemukan." });
        }

        const isOwnedTraining = row.admin_id === adminId
            ? true
            : Boolean(await Training.findOne({ where: { id: row.training_id, admin_id: adminId }, attributes: ["id"], raw: true }));
        if (!isOwnedTraining) {
            return res.status(404).json({ status: 404, message: "Riwayat latihan tidak ditemukan." });
        }

        const reviewedAt = reviewStatus === "Pending" ? null : new Date();
        await row.update({
            admin_id: row.admin_id ?? adminId,
            review_status: reviewStatus,
            coach_feedback: coachFeedback,
            reviewed_by: reviewStatus === "Pending" ? null : adminId,
            reviewed_at: reviewedAt,
        });

        if (reviewStatus !== "Pending") {
            await createNotification({
                userId: row.user_id,
                type: "training_reviewed",
                params: {
                    completed_id: row.id,
                    training_id: row.training_id,
                    training_name: row.training_name,
                    review_status: reviewStatus,
                    coach_feedback: coachFeedback ?? "",
                },
                dedupeKey: `training_reviewed:${row.id}:${reviewStatus}:${coachFeedback ?? ""}`.slice(0, 120),
            }).catch((e) => console.error("[notify] training_reviewed gagal:", e.message));
        }

        return res.status(200).json({
            status: 200,
            message: "Pemeriksaan latihan berhasil disimpan.",
            data: {
                id: row.id,
                reviewStatus: row.review_status,
                coachFeedback: row.coach_feedback,
                reviewedAt: row.reviewed_at,
            },
        });
    } catch (error) {
        console.error("ReviewCompletedTraining error!", error);
        return res.status(500).json({ status: 500, message: "Terjadi kesalahan pada server." });
    }
};

// ============================
// NOTIFIKASI ADMIN
// ============================

const ADMIN_NOTIFICATION_TYPES = Object.keys(CATEGORY_BY_TYPE).filter((type) => CATEGORY_BY_TYPE[type] === "admin");

export const GetAdminNotifications = async (req, res) => {
    try {
        const adminId = req.user.id;
        const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
        const pageSize = Math.min(Math.max(parseInt(req.query.limit, 10) || 20, 1), 50);

        const where = { user_id: adminId, type: { [Op.in]: ADMIN_NOTIFICATION_TYPES } };

        const [{ count, rows }, unreadCount] = await Promise.all([
            Notification.findAndCountAll({
                where,
                order: [["createdAt", "DESC"]],
                limit: pageSize,
                offset: (page - 1) * pageSize,
            }),
            Notification.count({ where: { ...where, is_read: false } }),
        ]);

        return res.status(200).json({
            status: 200,
            message: "Berhasil mengambil notifikasi admin.",
            data: rows.map((n) => {
                const { title, body } = renderNotification(n.type, n.params);
                return {
                    id: n.id,
                    type: n.type,
                    title,
                    body,
                    params: n.params,
                    route: ROUTE_BY_TYPE[n.type] ?? "dashboard",
                    is_read: n.is_read,
                    createdAt: n.createdAt,
                };
            }),
            unread_count: unreadCount,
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

export const GetAdminUnreadCount = async (req, res) => {
    try {
        const unreadCount = await Notification.count({
            where: { user_id: req.user.id, type: { [Op.in]: ADMIN_NOTIFICATION_TYPES }, is_read: false },
        });
        return res.status(200).json({
            status: 200,
            message: "Berhasil mengambil jumlah notifikasi belum dibaca.",
            data: { unread_count: unreadCount },
        });
    } catch (error) {
        console.error("Internal server 500 error!", error);
        return res.status(500).json({ status: 500, message: "Terjadi kesalahan pada server." });
    }
};

export const MarkAdminNotificationAsRead = async (req, res) => {
    try {
        const notification = await Notification.findOne({
            where: { id: req.params.notificationId, user_id: req.user.id, type: { [Op.in]: ADMIN_NOTIFICATION_TYPES } },
        });
        if (!notification) {
            return res.status(404).json({ status: 404, message: "Notifikasi tidak ditemukan." });
        }
        if (!notification.is_read) {
            await notification.update({ is_read: true, read_at: new Date() });
        }
        return res.status(200).json({ status: 200, message: "Notifikasi ditandai sudah dibaca." });
    } catch (error) {
        console.error("Internal server 500 error!", error);
        return res.status(500).json({ status: 500, message: "Terjadi kesalahan pada server." });
    }
};

export const MarkAllAdminNotificationsAsRead = async (req, res) => {
    try {
        await Notification.update(
            { is_read: true, read_at: new Date() },
            { where: { user_id: req.user.id, type: { [Op.in]: ADMIN_NOTIFICATION_TYPES }, is_read: false } }
        );
        return res.status(200).json({ status: 200, message: "Semua notifikasi ditandai sudah dibaca." });
    } catch (error) {
        console.error("Internal server 500 error!", error);
        return res.status(500).json({ status: 500, message: "Terjadi kesalahan pada server." });
    }
};

// ============================
// PENCARIAN GLOBAL ADMIN
// ============================

const MIN_QUERY_LENGTH = 2;
const EMAIL_MATCH_CAP = 200;
const emptyGroup = () => ({ total: 0, items: [] });

export const AdminGlobalSearch = async (req, res) => {
    try {
        const q = typeof req.query.q === "string" ? req.query.q.trim().slice(0, 100) : "";
        const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 5, 1), 10);

        if (q.length < MIN_QUERY_LENGTH) {
            return res.status(200).json({
                status: 200,
                message: "Kata kunci pencarian terlalu singkat.",
                data: {
                    query: q,
                    classes: emptyGroup(),
                    programs: emptyGroup(),
                    trainings: emptyGroup(),
                    exercises: emptyGroup(),
                    users: emptyGroup(),
                },
            });
        }

        const adminId = req.user.id;
        const pattern = `%${escapeLike(q)}%`;

        const searchUsers = async () => {
            const emailMatches = await Email.findAll({
                where: { email: { [Op.like]: pattern } },
                attributes: ["uid"],
                limit: EMAIL_MATCH_CAP,
                raw: true,
            });
            return User.findAndCountAll({
                where: {
                    role: "User",
                    [Op.or]: [
                        { username: { [Op.like]: pattern } },
                        ...(emailMatches.length ? [{ id: { [Op.in]: emailMatches.map((e) => e.uid) } }] : []),
                    ],
                },
                attributes: ["id", "username", "image"],
                order: [["username", "ASC"]],
                limit,
            });
        };

        const [classes, programs, trainings, exercises, users] = await Promise.all([
            Class.findAndCountAll({
                where: { admin_id: adminId, class_name: { [Op.like]: pattern } },
                attributes: ["id", "class_name", "class_type", "class_image"],
                order: [["class_name", "ASC"]],
                limit,
            }),
            TrainingProgram.findAndCountAll({
                where: { admin_id: adminId, program_name: { [Op.like]: pattern } },
                attributes: ["id", "program_name", "period_type", "status"],
                order: [["program_name", "ASC"]],
                limit,
            }),
            Training.findAndCountAll({
                where: { admin_id: adminId, training_name: { [Op.like]: pattern } },
                attributes: ["id", "training_name", "training_image"],
                order: [["training_name", "ASC"]],
                limit,
            }),
            Exercises.findAndCountAll({
                where: { admin_id: adminId, exercise_name: { [Op.like]: pattern } },
                attributes: ["id", "exercise_name", "exercise_image", "training_id"],
                include: [{ model: Training, as: "training", attributes: ["id", "training_name"] }],
                order: [["exercise_name", "ASC"]],
                limit,
            }),
            searchUsers(),
        ]);

        const emailRows = users.rows.length
            ? await Email.findAll({ where: { uid: { [Op.in]: users.rows.map((u) => u.id) } }, attributes: ["uid", "email"], raw: true })
            : [];
        const emailByUser = new Map(emailRows.map((e) => [e.uid, e.email]));

        return res.status(200).json({
            status: 200,
            message: "Berhasil melakukan pencarian.",
            data: {
                query: q,
                classes: {
                    total: classes.count,
                    items: classes.rows.map((c) => ({
                        id: c.id,
                        name: c.class_name,
                        class_type: c.class_type,
                        image: c.class_image,
                    })),
                },
                programs: {
                    total: programs.count,
                    items: programs.rows.map((p) => ({
                        id: p.id,
                        name: p.program_name,
                        period_type: p.period_type,
                        status: p.status,
                    })),
                },
                trainings: {
                    total: trainings.count,
                    items: trainings.rows.map((t) => ({
                        id: t.id,
                        name: t.training_name,
                        image: t.training_image,
                    })),
                },
                exercises: {
                    total: exercises.count,
                    items: exercises.rows.map((e) => ({
                        id: e.id,
                        name: e.exercise_name,
                        image: e.exercise_image,
                        trainingId: e.training_id,
                        trainingName: e.training?.training_name ?? null,
                    })),
                },
                users: {
                    total: users.count,
                    items: users.rows.map((u) => ({
                        id: u.id,
                        username: u.username,
                        image: u.image,
                        email: emailByUser.get(u.id) ?? null,
                    })),
                },
            },
        });
    } catch (error) {
        console.error("Internal server 500 error!", error);
        return res.status(500).json({ status: 500, message: "Terjadi kesalahan pada server." });
    }
};

const DEFAULT_ADMIN_THEME = {
    pageBg: "#eef2fb",
    surfaceBg: "#ffffff",
    sidebarBg: "#ffffff",
    textPrimary: "#0f172a",
    textSecondary: "#64748b",
    borderColor: "#e2e8f0",
    navText: "#64748b",
    navHoverBg: "#f1f5f9",
    navActiveBg: "#000000",
    navActiveText: "#ffffff",
    primaryBtnBg: "#000000",
    primaryBtnText: "#ffffff",
    heroBgFrom: "#262626",
    heroBgTo: "#000000",
    heroText: "#ffffff",
    accentColor: "#0b75e8",
    chartBarColor: "#171717",
    tandingCardFrom: "#0f766e",
    tandingCardTo: "#042f2e",
    seniCardFrom: "#d97706",
    seniCardTo: "#431407",
};

const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;

const parseThemePayload = (raw) => {
    let parsed = raw;
    if (typeof raw === "string") {
        try {
            parsed = JSON.parse(raw);
        } catch {
            parsed = {};
        }
    }
    if (!parsed || typeof parsed !== "object") parsed = {};

    const merged = { ...DEFAULT_ADMIN_THEME };
    for (const key of Object.keys(DEFAULT_ADMIN_THEME)) {
        const val = parsed[key];
        if (typeof val === "string" && HEX_COLOR_RE.test(val.trim())) {
            merged[key] = val.trim().toLowerCase();
        }
    }
    return merged;
};

export const GetAdminTheme = async (req, res) => {
    try {
        const row = await AdminThemePreference.findOne({
            where: { user_id: req.user.id },
            attributes: ["theme", "updatedAt"],
        });

        return res.status(200).json({
            status: 200,
            message: "Berhasil mengambil preferensi tema pelatih.",
            data: {
                theme: row ? parseThemePayload(row.theme) : { ...DEFAULT_ADMIN_THEME },
                isCustom: Boolean(row),
                updatedAt: row?.updatedAt ?? null,
            },
        });
    } catch (error) {
        console.error("GetAdminTheme error!", error);
        return res.status(500).json({ status: 500, message: "Terjadi kesalahan pada server." });
    }
};

export const UpdateAdminTheme = async (req, res) => {
    try {
        const rawTheme = req.body?.theme ?? req.body;
        if (!rawTheme || typeof rawTheme !== "object" || Array.isArray(rawTheme)) {
            return res.status(400).json({ status: 400, message: "Data tema warna tidak valid." });
        }

        const nextTheme = { ...DEFAULT_ADMIN_THEME };
        for (const [key, val] of Object.entries(rawTheme)) {
            if (!Object.prototype.hasOwnProperty.call(DEFAULT_ADMIN_THEME, key)) continue;
            if (typeof val !== "string" || !HEX_COLOR_RE.test(val.trim())) {
                return res.status(400).json({
                    status: 400,
                    message: `Format warna hex tidak valid untuk "${key}". Gunakan format #RRGGBB.`,
                });
            }
            nextTheme[key] = val.trim().toLowerCase();
        }

        const existing = await AdminThemePreference.findOne({ where: { user_id: req.user.id } });
        if (existing) {
            await existing.update({ theme: nextTheme });
        } else {
            await AdminThemePreference.create({ user_id: req.user.id, theme: nextTheme });
        }

        return res.status(200).json({
            status: 200,
            message: "Preferensi tema warna berhasil disimpan.",
            data: {
                theme: nextTheme,
                isCustom: true,
            },
        });
    } catch (error) {
        console.error("UpdateAdminTheme error!", error);
        return res.status(500).json({ status: 500, message: "Terjadi kesalahan pada server." });
    }
};

export const ResetAdminTheme = async (req, res) => {
    try {
        await AdminThemePreference.destroy({ where: { user_id: req.user.id } });
        return res.status(200).json({
            status: 200,
            message: "Tema warna dikembalikan ke default Hitam Putih.",
            data: {
                theme: { ...DEFAULT_ADMIN_THEME },
                isCustom: false,
            },
        });
    } catch (error) {
        console.error("ResetAdminTheme error!", error);
        return res.status(500).json({ status: 500, message: "Terjadi kesalahan pada server." });
    }
};
