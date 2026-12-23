import dayjs from "dayjs";
import { Op, literal } from "sequelize";
import cloudinary from "../config/cloudinary.js";
import db from "../config/db.js";
import Class from "../models/ClassModel.js";
import AgeGroup, { AGE_GROUPS } from "../models/AgeGroupModel.js";
import WeightClass from "../models/WeightClassModel.js";
import SeniCategory, { SENI_CATEGORIES } from "../models/SeniCategoryModel.js";
import ClassMember from "../models/ClassMemberModel.js";
import TrainingProgram from "../models/TrainingProgramModel.js";
import ProgramSchedule from "../models/ProgramScheduleModel.js";
import ProgramEnrollment from "../models/ProgramEnrollmentModel.js";
import SessionAttendance from "../models/SessionAttendanceModel.js";
import UserCompletedTraining from "../models/UserCompletedTraining.js";
import Training from "../models/TrainingModel.js";
import User from "../models/UsersModel.js";
import Email from "../models/EmailsModel.js";
import { checkFileSize, MAX_IMAGE_SIZE } from "../utils/FileValidator.js";
import { deleteFromCloudinary } from "../utils/CloudinaryHelper.js";
import { pickDefined } from "../utils/BulkHelper.js";
import { createNotification } from "../utils/NotificationService.js";

const ALLOWED_IMAGE_TYPES = ["image/jpg", "image/jpeg", "image/png", "image/webp"];
const CLASS_TYPES = ["Tanding", "Seni"];
const PERIOD_TYPES = ["Daily", "Weekly", "Monthly"];
const PROGRAM_STATUSES = ["Draft", "Published", "Archived"];
const SLOTS = ["Pagi", "Siang", "Sore"];
const SLOT_ORDER = { Pagi: 1, Siang: 2, Sore: 3 };
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const TIME_RE = /^([01]\d|2[0-3]):([0-5]\d)(?::([0-5]\d))?$/;

const serverError = (res, error) => {
    console.error("Internal server 500 error!", error);
    return res.status(500).json({ status: 500, message: "Terjadi kesalahan pada server." });
};

const validateImageFile = (image) => {
    if (!image) return null;
    if (!ALLOWED_IMAGE_TYPES.includes(image.mimetype)) {
        return `Tipe file ${image.mimetype} tidak didukung. Gunakan JPEG, JPG, PNG, atau WEBP.`;
    }
    return checkFileSize(image, MAX_IMAGE_SIZE, "Gambar");
};

const normalizeTime = (raw) => {
    if (typeof raw !== "string") return null;
    const match = raw.trim().match(TIME_RE);
    if (!match) return null;
    return `${match[1]}:${match[2]}:${match[3] ?? "00"}`;
};

const timeToSeconds = (t) => {
    const [h, m, s] = t.split(":").map(Number);
    return h * 3600 + m * 60 + (s || 0);
};

const formatWeight = (wc) =>
    wc
        ? {
              id: wc.id,
              class_id: wc.class_id,
              age_group_id: wc.age_group_id,
              weight_class_name: wc.weight_class_name,
              min_weight_kg: Number(wc.min_weight_kg),
              max_weight_kg: Number(wc.max_weight_kg),
          }
        : null;

const formatSeniCategory = (sc) =>
    sc
        ? {
              id: sc.id,
              class_id: sc.class_id,
              age_group_id: sc.age_group_id,
              category_name: sc.category_name,
          }
        : null;

const SENI_ORDER = { Tunggal: 1, Ganda: 2, Regu: 3 };

// ============================
// KELAS (TANDING / SENI)
// ============================

export const GetClasses = async (req, res) => {
    try {
        const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
        const pageSize = Math.min(Math.max(parseInt(req.query.limit, 10) || 12, 1), 50);
        const search = typeof req.query.search === "string" ? req.query.search.trim() : "";
        const classType = CLASS_TYPES.includes(req.query.class_type) ? req.query.class_type : null;

        const where = {
            admin_id: req.user.id,
            ...(classType ? { class_type: classType } : {}),
            ...(search ? { class_name: { [Op.like]: `%${search}%` } } : {}),
        };

        const { count, rows } = await Class.findAndCountAll({
            where,
            attributes: {
                include: [
                    [literal("(SELECT COUNT(*) FROM age_groups WHERE age_groups.class_id = classes.id)"), "ageGroupCount"],
                    [literal("(SELECT COUNT(*) FROM weight_classes WHERE weight_classes.class_id = classes.id)"), "weightClassCount"],
                    [literal("(SELECT COUNT(*) FROM seni_categories WHERE seni_categories.class_id = classes.id)"), "seniCategoryCount"],
                    [literal("(SELECT COUNT(*) FROM class_members WHERE class_members.class_id = classes.id)"), "memberCount"],
                    [literal("(SELECT COUNT(*) FROM training_programs WHERE training_programs.class_id = classes.id)"), "programCount"],
                ],
            },
            include: [
                {
                    model: AgeGroup,
                    as: "age_groups",
                    attributes: ["id", "age_group_name", "age_group_image"],
                    separate: true,
                    order: [["age_group_name", "ASC"]],
                },
            ],
            order: [["createdAt", "DESC"]],
            limit: pageSize,
            offset: (page - 1) * pageSize,
            distinct: true,
        });

        return res.status(200).json({
            status: 200,
            message: "Berhasil mengambil daftar kelas.",
            data: rows,
            pagination: {
                page,
                limit: pageSize,
                totalItems: count,
                totalPages: Math.max(Math.ceil(count / pageSize), 1),
            },
        });
    } catch (error) {
        return serverError(res, error);
    }
};

export const CreateClass = async (req, res) => {
    let uploadResult = null;
    try {
        const className = String(req.body?.class_name ?? req.body?.name ?? "").trim();
        const classType = String(req.body?.class_type ?? "").trim();
        const image = req.files?.image;

        if (!className) {
            return res.status(400).json({ status: 400, message: "Nama kelas wajib diisi." });
        }
        if (!CLASS_TYPES.includes(classType)) {
            return res.status(400).json({ status: 400, message: "Jenis kelas harus Tanding atau Seni." });
        }

        const duplicate = await Class.findOne({ where: { class_name: className, class_type: classType, admin_id: req.user.id } });
        if (duplicate) {
            return res.status(400).json({ status: 400, message: `Kelas ${classType} dengan nama "${className}" sudah ada.` });
        }

        const imgErr = validateImageFile(image);
        if (imgErr) return res.status(400).json({ status: 400, message: imgErr });

        if (image) {
            uploadResult = await cloudinary.uploader.upload(image.tempFilePath, { folder: "TapakSuci/classes" });
        }

        const created = await Class.create({
            class_name: className,
            class_type: classType,
            class_image: uploadResult?.secure_url ?? null,
            class_image_id: uploadResult?.public_id ?? null,
            admin_id: req.user.id,
        });

        return res.status(201).json({
            status: 201,
            message: "Kelas berhasil dibuat.",
            data: created,
        });
    } catch (error) {
        if (uploadResult?.public_id) await deleteFromCloudinary({ images: [uploadResult.public_id] });
        return serverError(res, error);
    }
};

export const GetClassById = async (req, res) => {
    try {
        const { classId } = req.params;
        const cls = await Class.findOne({
            where: { id: classId, admin_id: req.user.id },
            include: [
                {
                    model: AgeGroup,
                    as: "age_groups",
                    attributes: {
                        include: [
                            [literal("(SELECT COUNT(*) FROM weight_classes WHERE weight_classes.age_group_id = age_groups.id)"), "weightClassCount"],
                            [literal("(SELECT COUNT(*) FROM seni_categories WHERE seni_categories.age_group_id = age_groups.id)"), "seniCategoryCount"],
                            [literal("(SELECT COUNT(*) FROM class_members WHERE class_members.age_group_id = age_groups.id)"), "memberCount"],
                        ],
                    },
                    include: [
                        {
                            model: WeightClass,
                            as: "weight_classes",
                            attributes: ["id", "class_id", "age_group_id", "weight_class_name", "min_weight_kg", "max_weight_kg"],
                        },
                        {
                            model: SeniCategory,
                            as: "seni_categories",
                            attributes: ["id", "class_id", "age_group_id", "category_name"],
                        },
                    ],
                },
                {
                    model: ClassMember,
                    as: "members",
                    include: [
                        {
                            model: User,
                            as: "user",
                            attributes: ["id", "username", "image", "activation_status", "createdAt"],
                            include: [{ model: Email, as: "email", attributes: ["email"] }],
                        },
                        { model: AgeGroup, as: "age_group", attributes: ["id", "age_group_name"] },
                        { model: WeightClass, as: "weight_class", attributes: ["id", "weight_class_name", "min_weight_kg", "max_weight_kg"] },
                        { model: SeniCategory, as: "seni_category", attributes: ["id", "category_name"] },
                    ],
                },
            ],
        });

        if (!cls) {
            return res.status(404).json({ status: 404, message: "Kelas tidak ditemukan." });
        }

        const json = cls.toJSON();
        json.age_groups = (json.age_groups ?? []).map((ag) => ({
            ...ag,
            weight_classes: (ag.weight_classes ?? []).map(formatWeight),
            seni_categories: (ag.seni_categories ?? [])
                .map(formatSeniCategory)
                .sort((a, b) => (SENI_ORDER[a.category_name] ?? 9) - (SENI_ORDER[b.category_name] ?? 9)),
        }));
        json.members = (json.members ?? []).map((m) => ({
            id: m.id,
            user_id: m.user_id,
            age_group_id: m.age_group_id,
            age_group_name: m.age_group?.age_group_name ?? null,
            weight_class_id: m.weight_class_id ?? null,
            weight_class_name: m.weight_class?.weight_class_name ?? null,
            min_weight_kg: m.weight_class ? Number(m.weight_class.min_weight_kg) : null,
            max_weight_kg: m.weight_class ? Number(m.weight_class.max_weight_kg) : null,
            seni_category_id: m.seni_category_id ?? null,
            seni_category_name: m.seni_category?.category_name ?? null,
            username: m.user?.username ?? null,
            email: m.user?.email?.email ?? null,
            image: m.user?.image ?? null,
            activation_status: m.user?.activation_status ?? "Active",
            joinedAt: m.createdAt,
        }));

        return res.status(200).json({
            status: 200,
            message: "Berhasil mengambil detail kelas.",
            data: json,
        });
    } catch (error) {
        return serverError(res, error);
    }
};

export const UpdateClass = async (req, res) => {
    let uploadResult = null;
    try {
        const { classId } = req.params;
        const cls = await Class.findOne({ where: { id: classId, admin_id: req.user.id } });
        if (!cls) {
            return res.status(404).json({ status: 404, message: "Kelas tidak ditemukan." });
        }

        const className = req.body?.class_name ?? req.body?.name;
        const classType = req.body?.class_type;
        const image = req.files?.image;

        const nextName = className !== undefined ? String(className).trim() : cls.class_name;
        const nextType = classType !== undefined ? String(classType).trim() : cls.class_type;

        if (!nextName) {
            return res.status(400).json({ status: 400, message: "Nama kelas tidak boleh kosong." });
        }
        if (!CLASS_TYPES.includes(nextType)) {
            return res.status(400).json({ status: 400, message: "Jenis kelas harus Tanding atau Seni." });
        }

        const duplicate = await Class.findOne({
            where: { class_name: nextName, class_type: nextType, admin_id: req.user.id, id: { [Op.ne]: classId } },
        });
        if (duplicate) {
            return res.status(400).json({ status: 400, message: `Kelas ${nextType} dengan nama "${nextName}" sudah ada.` });
        }

        const imgErr = validateImageFile(image);
        if (imgErr) return res.status(400).json({ status: 400, message: imgErr });

        if (image) {
            uploadResult = await cloudinary.uploader.upload(image.tempFilePath, { folder: "TapakSuci/classes" });
        }

        const oldImageId = cls.class_image_id;
        await cls.update(
            pickDefined({
                class_name: nextName,
                class_type: nextType,
                class_image: uploadResult?.secure_url,
                class_image_id: uploadResult?.public_id,
            })
        );

        if (uploadResult && oldImageId) {
            await deleteFromCloudinary({ images: [oldImageId] });
        }

        return res.status(200).json({
            status: 200,
            message: "Kelas berhasil diperbarui.",
            data: cls,
        });
    } catch (error) {
        if (uploadResult?.public_id) await deleteFromCloudinary({ images: [uploadResult.public_id] });
        return serverError(res, error);
    }
};

export const DeleteClass = async (req, res) => {
    try {
        const { classId } = req.params;
        const cls = await Class.findOne({ where: { id: classId, admin_id: req.user.id } });
        if (!cls) {
            return res.status(404).json({ status: 404, message: "Kelas tidak ditemukan." });
        }

        const ageGroups = await AgeGroup.findAll({
            where: { class_id: classId },
            attributes: ["age_group_image_id"],
            raw: true,
        });
        const images = [cls.class_image_id, ...ageGroups.map((c) => c.age_group_image_id)].filter(Boolean);

        await cls.destroy();
        await deleteFromCloudinary({ images });

        return res.status(200).json({ status: 200, message: "Kelas berhasil dihapus." });
    } catch (error) {
        return serverError(res, error);
    }
};

// ============================
// GOLONGAN UMUR (TETAP 6 OPSI)
// ============================

export const GetAllAgeGroups = async (req, res) => {
    try {
        const classId = typeof req.query.class_id === "string" ? req.query.class_id.trim() : "";
        const classType = CLASS_TYPES.includes(req.query.class_type) ? req.query.class_type : null;
        const search = typeof req.query.search === "string" ? req.query.search.trim() : "";

        const ageGroups = await AgeGroup.findAll({
            where: {
                ...(classId ? { class_id: classId } : {}),
                ...(search ? { age_group_name: { [Op.like]: `%${search}%` } } : {}),
            },
            attributes: {
                include: [
                    [literal("(SELECT COUNT(*) FROM weight_classes WHERE weight_classes.age_group_id = age_groups.id)"), "weightClassCount"],
                    [literal("(SELECT COUNT(*) FROM seni_categories WHERE seni_categories.age_group_id = age_groups.id)"), "seniCategoryCount"],
                    [literal("(SELECT COUNT(*) FROM class_members WHERE class_members.age_group_id = age_groups.id)"), "memberCount"],
                ],
            },
            include: [
                {
                    model: Class,
                    as: "class",
                    attributes: ["id", "class_name", "class_type", "class_image"],
                    where: {
                        admin_id: req.user.id,
                        ...(classType ? { class_type: classType } : {}),
                    },
                },
                {
                    model: WeightClass,
                    as: "weight_classes",
                    attributes: ["id", "class_id", "age_group_id", "weight_class_name", "min_weight_kg", "max_weight_kg"],
                },
                {
                    model: SeniCategory,
                    as: "seni_categories",
                    attributes: ["id", "class_id", "age_group_id", "category_name"],
                },
            ],
            order: [["createdAt", "DESC"]],
        });

        return res.status(200).json({
            status: 200,
            message: "Berhasil mengambil daftar golongan umur.",
            data: ageGroups.map((ag) => {
                const json = ag.toJSON();
                json.weight_classes = (json.weight_classes ?? []).map(formatWeight);
                json.seni_categories = (json.seni_categories ?? [])
                    .map(formatSeniCategory)
                    .sort((a, b) => (SENI_ORDER[a.category_name] ?? 9) - (SENI_ORDER[b.category_name] ?? 9));
                return json;
            }),
        });
    } catch (error) {
        return serverError(res, error);
    }
};

export const GetAgeGroupsByClass = async (req, res) => {
    try {
        const { classId } = req.params;
        const cls = await Class.findOne({ where: { id: classId, admin_id: req.user.id }, attributes: ["id", "class_name", "class_type"] });
        if (!cls) {
            return res.status(404).json({ status: 404, message: "Kelas tidak ditemukan." });
        }

        const ageGroups = await AgeGroup.findAll({
            where: { class_id: classId },
            attributes: {
                include: [
                    [literal("(SELECT COUNT(*) FROM weight_classes WHERE weight_classes.age_group_id = age_groups.id)"), "weightClassCount"],
                    [literal("(SELECT COUNT(*) FROM seni_categories WHERE seni_categories.age_group_id = age_groups.id)"), "seniCategoryCount"],
                    [literal("(SELECT COUNT(*) FROM class_members WHERE class_members.age_group_id = age_groups.id)"), "memberCount"],
                ],
            },
            include: [
                {
                    model: WeightClass,
                    as: "weight_classes",
                    attributes: ["id", "class_id", "age_group_id", "weight_class_name", "min_weight_kg", "max_weight_kg"],
                },
                {
                    model: SeniCategory,
                    as: "seni_categories",
                    attributes: ["id", "class_id", "age_group_id", "category_name"],
                },
            ],
            order: [["age_group_name", "ASC"]],
        });

        return res.status(200).json({
            status: 200,
            message: "Berhasil mengambil daftar golongan umur kelas.",
            data: ageGroups.map((ag) => {
                const json = ag.toJSON();
                json.weight_classes = (json.weight_classes ?? []).map(formatWeight);
                json.seni_categories = (json.seni_categories ?? [])
                    .map(formatSeniCategory)
                    .sort((a, b) => (SENI_ORDER[a.category_name] ?? 9) - (SENI_ORDER[b.category_name] ?? 9));
                return json;
            }),
        });
    } catch (error) {
        return serverError(res, error);
    }
};

export const GetAgeGroupById = async (req, res) => {
    try {
        const { ageGroupId, classId } = req.params;
        const where = { id: ageGroupId, ...(classId ? { class_id: classId } : {}) };

        const ageGroup = await AgeGroup.findOne({
            where,
            include: [
                {
                    model: Class,
                    as: "class",
                    attributes: ["id", "class_name", "class_type", "class_image"],
                    where: { admin_id: req.user.id },
                },
                {
                    model: WeightClass,
                    as: "weight_classes",
                    attributes: {
                        include: [
                            [literal("(SELECT COUNT(*) FROM class_members WHERE class_members.weight_class_id = weight_classes.id)"), "memberCount"],
                        ],
                    },
                    order: [["min_weight_kg", "ASC"]],
                },
                {
                    model: SeniCategory,
                    as: "seni_categories",
                    attributes: {
                        include: [
                            [literal("(SELECT COUNT(*) FROM class_members WHERE class_members.seni_category_id = seni_categories.id)"), "memberCount"],
                        ],
                    },
                },
                {
                    model: ClassMember,
                    as: "members",
                    include: [
                        {
                            model: User,
                            as: "user",
                            attributes: ["id", "username", "image", "activation_status", "createdAt"],
                            include: [{ model: Email, as: "email", attributes: ["email"] }],
                        },
                        { model: WeightClass, as: "weight_class", attributes: ["id", "weight_class_name", "min_weight_kg", "max_weight_kg"] },
                        { model: SeniCategory, as: "seni_category", attributes: ["id", "category_name"] },
                    ],
                },
            ],
        });

        if (!ageGroup) {
            return res.status(404).json({ status: 404, message: "Golongan umur tidak ditemukan." });
        }

        const json = ageGroup.toJSON();
        json.weight_classes = (json.weight_classes ?? [])
            .map((wc) => ({
                ...formatWeight(wc),
                memberCount: Number(wc.memberCount ?? 0),
            }))
            .sort((a, b) => a.min_weight_kg - b.min_weight_kg);

        json.seni_categories = (json.seni_categories ?? [])
            .map((sc) => ({
                ...formatSeniCategory(sc),
                memberCount: Number(sc.memberCount ?? 0),
            }))
            .sort((a, b) => (SENI_ORDER[a.category_name] ?? 9) - (SENI_ORDER[b.category_name] ?? 9));

        json.members = (json.members ?? []).map((m) => ({
            id: m.id,
            user_id: m.user_id,
            weight_class_id: m.weight_class_id ?? null,
            weight_class_name: m.weight_class?.weight_class_name ?? null,
            min_weight_kg: m.weight_class ? Number(m.weight_class.min_weight_kg) : null,
            max_weight_kg: m.weight_class ? Number(m.weight_class.max_weight_kg) : null,
            seni_category_id: m.seni_category_id ?? null,
            seni_category_name: m.seni_category?.category_name ?? null,
            username: m.user?.username ?? null,
            email: m.user?.email?.email ?? null,
            image: m.user?.image ?? null,
            activation_status: m.user?.activation_status ?? "Active",
            joinedAt: m.createdAt,
        }));

        return res.status(200).json({
            status: 200,
            message: "Berhasil mengambil detail golongan umur.",
            data: json,
        });
    } catch (error) {
        return serverError(res, error);
    }
};

export const CreateAgeGroup = async (req, res) => {
    let uploadResult = null;
    try {
        const classId = req.params.classId ?? req.body?.class_id;
        const ageGroupName = String(req.body?.age_group_name ?? "").trim();
        const image = req.files?.image;

        if (!classId) {
            return res.status(400).json({ status: 400, message: "Kelas wajib dipilih." });
        }

        const cls = await Class.findOne({ where: { id: classId, admin_id: req.user.id } });
        if (!cls) {
            return res.status(404).json({ status: 404, message: "Kelas tidak ditemukan." });
        }

        if (!AGE_GROUPS.includes(ageGroupName)) {
            return res.status(400).json({
                status: 400,
                message: `Golongan umur "${ageGroupName}" tidak valid. Pilihan: ${AGE_GROUPS.join(", ")}.`,
            });
        }

        const duplicate = await AgeGroup.findOne({ where: { class_id: classId, age_group_name: ageGroupName } });
        if (duplicate) {
            return res.status(400).json({ status: 400, message: `Golongan umur "${ageGroupName}" sudah ada di kelas ini.` });
        }

        const imgErr = validateImageFile(image);
        if (imgErr) return res.status(400).json({ status: 400, message: imgErr });

        if (image) {
            uploadResult = await cloudinary.uploader.upload(image.tempFilePath, { folder: "TapakSuci/age_groups" });
        }

        const created = await AgeGroup.create({
            class_id: classId,
            age_group_name: ageGroupName,
            age_group_image: uploadResult?.secure_url ?? null,
            age_group_image_id: uploadResult?.public_id ?? null,
        });

        return res.status(201).json({
            status: 201,
            message: "Golongan umur berhasil ditambahkan.",
            data: created,
        });
    } catch (error) {
        if (uploadResult?.public_id) await deleteFromCloudinary({ images: [uploadResult.public_id] });
        return serverError(res, error);
    }
};

export const UpdateAgeGroup = async (req, res) => {
    let uploadResult = null;
    try {
        const { ageGroupId, classId } = req.params;
        const ageGroup = await AgeGroup.findOne({
            where: { id: ageGroupId, ...(classId ? { class_id: classId } : {}) },
            include: [{ model: Class, as: "class", attributes: ["id"], where: { admin_id: req.user.id } }],
        });

        if (!ageGroup) {
            return res.status(404).json({ status: 404, message: "Golongan umur tidak ditemukan." });
        }

        const nextName =
            req.body?.age_group_name !== undefined ? String(req.body.age_group_name).trim() : ageGroup.age_group_name;
        const image = req.files?.image;

        if (!AGE_GROUPS.includes(nextName)) {
            return res.status(400).json({
                status: 400,
                message: `Golongan umur "${nextName}" tidak valid. Pilihan: ${AGE_GROUPS.join(", ")}.`,
            });
        }

        const duplicate = await AgeGroup.findOne({
            where: { class_id: ageGroup.class_id, age_group_name: nextName, id: { [Op.ne]: ageGroupId } },
        });
        if (duplicate) {
            return res.status(400).json({ status: 400, message: `Golongan umur "${nextName}" sudah ada di kelas ini.` });
        }

        const imgErr = validateImageFile(image);
        if (imgErr) return res.status(400).json({ status: 400, message: imgErr });

        if (image) {
            uploadResult = await cloudinary.uploader.upload(image.tempFilePath, { folder: "TapakSuci/age_groups" });
        }

        const oldImageId = ageGroup.age_group_image_id;
        await ageGroup.update(
            pickDefined({
                age_group_name: nextName,
                age_group_image: uploadResult?.secure_url,
                age_group_image_id: uploadResult?.public_id,
            })
        );

        if (uploadResult && oldImageId) {
            await deleteFromCloudinary({ images: [oldImageId] });
        }

        return res.status(200).json({
            status: 200,
            message: "Golongan umur berhasil diperbarui.",
            data: ageGroup,
        });
    } catch (error) {
        if (uploadResult?.public_id) await deleteFromCloudinary({ images: [uploadResult.public_id] });
        return serverError(res, error);
    }
};

export const DeleteAgeGroup = async (req, res) => {
    try {
        const { ageGroupId, classId } = req.params;
        const ageGroup = await AgeGroup.findOne({
            where: { id: ageGroupId, ...(classId ? { class_id: classId } : {}) },
            include: [{ model: Class, as: "class", attributes: ["id"], where: { admin_id: req.user.id } }],
        });
        if (!ageGroup) {
            return res.status(404).json({ status: 404, message: "Golongan umur tidak ditemukan." });
        }

        const oldImg = ageGroup.age_group_image_id;
        await ageGroup.destroy();
        if (oldImg) await deleteFromCloudinary({ images: [oldImg] });

        return res.status(200).json({ status: 200, message: "Golongan umur berhasil dihapus." });
    } catch (error) {
        return serverError(res, error);
    }
};

// ============================
// KELAS BERAT BADAN
// ============================

export const GetWeightClasses = async (req, res) => {
    try {
        const ageGroupId = req.params.ageGroupId ?? (typeof req.query.age_group_id === "string" ? req.query.age_group_id.trim() : "");
        const classId = typeof req.query.class_id === "string" ? req.query.class_id.trim() : "";

        const where = {
            ...(ageGroupId ? { age_group_id: ageGroupId } : {}),
            ...(classId ? { class_id: classId } : {}),
        };

        const rows = await WeightClass.findAll({
            where: Object.keys(where).length ? where : undefined,
            attributes: {
                include: [
                    [literal("(SELECT COUNT(*) FROM class_members WHERE class_members.weight_class_id = weight_classes.id)"), "memberCount"],
                ],
            },
            include: [
                { model: AgeGroup, as: "age_group", attributes: ["id", "age_group_name"] },
                { model: Class, as: "class", attributes: ["id", "class_name", "class_type"], where: { admin_id: req.user.id } },
            ],
            order: [["min_weight_kg", "ASC"], ["weight_class_name", "ASC"]],
        });

        return res.status(200).json({
            status: 200,
            message: "Berhasil mengambil daftar kelas berat badan.",
            data: rows.map((wc) => ({
                ...formatWeight(wc),
                memberCount: Number(wc.get("memberCount") ?? 0),
                age_group: wc.age_group ?? null,
                class: wc.class ?? null,
            })),
        });
    } catch (error) {
        return serverError(res, error);
    }
};

export const CreateWeightClass = async (req, res) => {
    try {
        const ageGroupId = req.params.ageGroupId ?? String(req.body?.age_group_id ?? "").trim();
        const weightClassName = String(req.body?.weight_class_name ?? req.body?.name ?? req.body?.kelas ?? "").trim();
        const minWeight = Number(req.body?.min_weight_kg);
        const maxWeight = Number(req.body?.max_weight_kg);

        if (!ageGroupId) {
            return res.status(400).json({ status: 400, message: "Golongan umur wajib dipilih." });
        }

        const ageGroup = await AgeGroup.findByPk(ageGroupId, {
            include: [{ model: Class, as: "class", attributes: ["id", "class_type"], where: { admin_id: req.user.id } }],
        });
        if (!ageGroup) {
            return res.status(404).json({ status: 404, message: "Golongan umur tidak ditemukan." });
        }
        if (ageGroup.class?.class_type !== "Tanding") {
            return res.status(400).json({
                status: 400,
                message: "Kelas berat badan hanya berlaku untuk kelas Tanding. Kelas Seni menggunakan kategori TGR.",
            });
        }

        if (!weightClassName) {
            return res.status(400).json({ status: 400, message: "Nama kelas berat badan wajib diisi." });
        }
        if (!Number.isFinite(minWeight) || minWeight <= 0) {
            return res.status(400).json({ status: 400, message: "Rentang berat badan awal (kg) harus lebih dari 0." });
        }
        if (!Number.isFinite(maxWeight) || maxWeight < minWeight) {
            return res.status(400).json({
                status: 400,
                message: "Rentang berat badan akhir (kg) harus lebih besar atau sama dengan berat awal.",
            });
        }

        const duplicate = await WeightClass.findOne({
            where: { age_group_id: ageGroupId, weight_class_name: weightClassName },
        });
        if (duplicate) {
            return res.status(400).json({
                status: 400,
                message: `Kelas berat badan "${weightClassName}" sudah ada pada golongan umur ${ageGroup.age_group_name}.`,
            });
        }

        const created = await WeightClass.create({
            class_id: ageGroup.class_id,
            age_group_id: ageGroupId,
            weight_class_name: weightClassName,
            min_weight_kg: minWeight,
            max_weight_kg: maxWeight,
        });

        return res.status(201).json({
            status: 201,
            message: "Kelas berat badan berhasil ditambahkan.",
            data: formatWeight(created),
        });
    } catch (error) {
        return serverError(res, error);
    }
};

export const UpdateWeightClass = async (req, res) => {
    try {
        const { weightClassId } = req.params;
        const wc = await WeightClass.findByPk(weightClassId, {
            include: [{ model: Class, as: "class", attributes: ["id"], where: { admin_id: req.user.id } }],
        });
        if (!wc) {
            return res.status(404).json({ status: 404, message: "Kelas berat badan tidak ditemukan." });
        }

        const nextName =
            req.body?.weight_class_name !== undefined
                ? String(req.body.weight_class_name).trim()
                : wc.weight_class_name;
        const nextMin = req.body?.min_weight_kg !== undefined ? Number(req.body.min_weight_kg) : Number(wc.min_weight_kg);
        const nextMax = req.body?.max_weight_kg !== undefined ? Number(req.body.max_weight_kg) : Number(wc.max_weight_kg);

        if (!nextName) {
            return res.status(400).json({ status: 400, message: "Nama kelas berat badan wajib diisi." });
        }
        if (!Number.isFinite(nextMin) || nextMin <= 0) {
            return res.status(400).json({ status: 400, message: "Rentang berat badan awal (kg) harus lebih dari 0." });
        }
        if (!Number.isFinite(nextMax) || nextMax < nextMin) {
            return res.status(400).json({
                status: 400,
                message: "Rentang berat badan akhir (kg) harus lebih besar atau sama dengan berat awal.",
            });
        }

        const duplicate = await WeightClass.findOne({
            where: {
                age_group_id: wc.age_group_id,
                weight_class_name: nextName,
                id: { [Op.ne]: weightClassId },
            },
        });
        if (duplicate) {
            return res.status(400).json({ status: 400, message: `Kelas berat badan "${nextName}" sudah ada.` });
        }

        await wc.update({
            weight_class_name: nextName,
            min_weight_kg: nextMin,
            max_weight_kg: nextMax,
        });

        return res.status(200).json({
            status: 200,
            message: "Kelas berat badan berhasil diperbarui.",
            data: formatWeight(wc),
        });
    } catch (error) {
        return serverError(res, error);
    }
};

export const DeleteWeightClass = async (req, res) => {
    try {
        const { weightClassId } = req.params;
        const wc = await WeightClass.findByPk(weightClassId, {
            include: [{ model: Class, as: "class", attributes: ["id"], where: { admin_id: req.user.id } }],
        });
        if (!wc) {
            return res.status(404).json({ status: 404, message: "Kelas berat badan tidak ditemukan." });
        }
        await wc.destroy();
        return res.status(200).json({ status: 200, message: "Kelas berat badan berhasil dihapus." });
    } catch (error) {
        return serverError(res, error);
    }
};

// ============================
// KATEGORI TGR SENI (TUNGGAL / GANDA / REGU)
// ============================

export const GetSeniCategories = async (req, res) => {
    try {
        const ageGroupId = req.params.ageGroupId ?? (typeof req.query.age_group_id === "string" ? req.query.age_group_id.trim() : "");
        const classId = typeof req.query.class_id === "string" ? req.query.class_id.trim() : "";

        const where = {
            ...(ageGroupId ? { age_group_id: ageGroupId } : {}),
            ...(classId ? { class_id: classId } : {}),
        };

        const rows = await SeniCategory.findAll({
            where: Object.keys(where).length ? where : undefined,
            attributes: {
                include: [
                    [literal("(SELECT COUNT(*) FROM class_members WHERE class_members.seni_category_id = seni_categories.id)"), "memberCount"],
                ],
            },
            include: [
                { model: AgeGroup, as: "age_group", attributes: ["id", "age_group_name"] },
                { model: Class, as: "class", attributes: ["id", "class_name", "class_type"], where: { admin_id: req.user.id } },
            ],
        });

        const sorted = rows
            .map((sc) => ({
                ...formatSeniCategory(sc),
                memberCount: Number(sc.get("memberCount") ?? 0),
                age_group: sc.age_group ?? null,
                class: sc.class ?? null,
            }))
            .sort((a, b) => (SENI_ORDER[a.category_name] ?? 9) - (SENI_ORDER[b.category_name] ?? 9));

        return res.status(200).json({
            status: 200,
            message: "Berhasil mengambil daftar kategori TGR.",
            data: sorted,
        });
    } catch (error) {
        return serverError(res, error);
    }
};

export const CreateSeniCategory = async (req, res) => {
    try {
        const ageGroupId = req.params.ageGroupId ?? String(req.body?.age_group_id ?? "").trim();
        const categoryName = String(req.body?.category_name ?? "").trim();

        if (!ageGroupId) {
            return res.status(400).json({ status: 400, message: "Golongan umur wajib dipilih." });
        }

        const ageGroup = await AgeGroup.findByPk(ageGroupId, {
            include: [{ model: Class, as: "class", attributes: ["id", "class_type"], where: { admin_id: req.user.id } }],
        });
        if (!ageGroup) {
            return res.status(404).json({ status: 404, message: "Golongan umur tidak ditemukan." });
        }
        if (ageGroup.class?.class_type !== "Seni") {
            return res.status(400).json({
                status: 400,
                message: "Kategori TGR (Tunggal, Ganda, Regu) hanya berlaku untuk kelas Seni.",
            });
        }

        if (!SENI_CATEGORIES.includes(categoryName)) {
            return res.status(400).json({
                status: 400,
                message: `Kategori "${categoryName}" tidak valid. Pilihan: ${SENI_CATEGORIES.join(", ")}.`,
            });
        }

        const duplicate = await SeniCategory.findOne({
            where: { age_group_id: ageGroupId, category_name: categoryName },
        });
        if (duplicate) {
            return res.status(400).json({
                status: 400,
                message: `Kategori "${categoryName}" sudah ada pada golongan umur ${ageGroup.age_group_name}.`,
            });
        }

        const created = await SeniCategory.create({
            class_id: ageGroup.class_id,
            age_group_id: ageGroupId,
            category_name: categoryName,
        });

        return res.status(201).json({
            status: 201,
            message: "Kategori TGR berhasil ditambahkan.",
            data: formatSeniCategory(created),
        });
    } catch (error) {
        return serverError(res, error);
    }
};

export const DeleteSeniCategory = async (req, res) => {
    try {
        const { seniCategoryId } = req.params;
        const sc = await SeniCategory.findByPk(seniCategoryId, {
            include: [{ model: Class, as: "class", attributes: ["id"], where: { admin_id: req.user.id } }],
        });
        if (!sc) {
            return res.status(404).json({ status: 404, message: "Kategori TGR tidak ditemukan." });
        }
        await sc.destroy();
        return res.status(200).json({ status: 200, message: "Kategori TGR berhasil dihapus." });
    } catch (error) {
        return serverError(res, error);
    }
};

// ============================
// ANGGOTA KELAS, GOLONGAN UMUR & BERAT BADAN
// ============================

export const GetClassMembers = async (req, res) => {
    try {
        const { classId } = req.params;
        const cls = await Class.findOne({ where: { id: classId, admin_id: req.user.id }, attributes: ["id"] });
        if (!cls) return res.status(404).json({ status: 404, message: "Kelas tidak ditemukan." });

        const members = await ClassMember.findAll({
            where: { class_id: classId },
            include: [
                {
                    model: User,
                    as: "user",
                    attributes: ["id", "username", "image", "activation_status"],
                    include: [{ model: Email, as: "email", attributes: ["email"] }],
                },
                { model: AgeGroup, as: "age_group", attributes: ["id", "age_group_name"] },
                { model: WeightClass, as: "weight_class", attributes: ["id", "weight_class_name", "min_weight_kg", "max_weight_kg"] },
                { model: SeniCategory, as: "seni_category", attributes: ["id", "category_name"] },
            ],
            order: [["createdAt", "DESC"]],
        });

        return res.status(200).json({
            status: 200,
            message: "Berhasil mengambil daftar anggota kelas.",
            data: members.map((m) => ({
                id: m.id,
                user_id: m.user_id,
                class_id: m.class_id,
                age_group_id: m.age_group_id,
                age_group_name: m.age_group?.age_group_name ?? null,
                weight_class_id: m.weight_class_id ?? null,
                weight_class_name: m.weight_class?.weight_class_name ?? null,
                min_weight_kg: m.weight_class ? Number(m.weight_class.min_weight_kg) : null,
                max_weight_kg: m.weight_class ? Number(m.weight_class.max_weight_kg) : null,
                seni_category_id: m.seni_category_id ?? null,
                seni_category_name: m.seni_category?.category_name ?? null,
                username: m.user?.username ?? null,
                email: m.user?.email?.email ?? null,
                image: m.user?.image ?? null,
                activation_status: m.user?.activation_status ?? "Active",
                joinedAt: m.createdAt,
            })),
        });
    } catch (error) {
        return serverError(res, error);
    }
};

export const GetAgeGroupMembers = async (req, res) => {
    try {
        const { classId, ageGroupId } = req.params;
        const ageGroup = await AgeGroup.findOne({
            where: { id: ageGroupId, ...(classId ? { class_id: classId } : {}) },
            include: [{ model: Class, as: "class", attributes: ["id"], where: { admin_id: req.user.id } }],
        });
        if (!ageGroup) return res.status(404).json({ status: 404, message: "Golongan umur tidak ditemukan." });

        const members = await ClassMember.findAll({
            where: { age_group_id: ageGroupId },
            include: [
                {
                    model: User,
                    as: "user",
                    attributes: ["id", "username", "image", "activation_status"],
                    include: [{ model: Email, as: "email", attributes: ["email"] }],
                },
                { model: WeightClass, as: "weight_class", attributes: ["id", "weight_class_name", "min_weight_kg", "max_weight_kg"] },
                { model: SeniCategory, as: "seni_category", attributes: ["id", "category_name"] },
            ],
            order: [["createdAt", "DESC"]],
        });

        return res.status(200).json({
            status: 200,
            message: "Berhasil mengambil daftar anggota golongan umur.",
            data: members.map((m) => ({
                id: m.id,
                user_id: m.user_id,
                class_id: m.class_id,
                age_group_id: m.age_group_id,
                weight_class_id: m.weight_class_id ?? null,
                weight_class_name: m.weight_class?.weight_class_name ?? null,
                min_weight_kg: m.weight_class ? Number(m.weight_class.min_weight_kg) : null,
                max_weight_kg: m.weight_class ? Number(m.weight_class.max_weight_kg) : null,
                seni_category_id: m.seni_category_id ?? null,
                seni_category_name: m.seni_category?.category_name ?? null,
                username: m.user?.username ?? null,
                email: m.user?.email?.email ?? null,
                image: m.user?.image ?? null,
                activation_status: m.user?.activation_status ?? "Active",
                joinedAt: m.createdAt,
            })),
        });
    } catch (error) {
        return serverError(res, error);
    }
};

export const AssignAgeGroupMembers = async (req, res) => {
    try {
        const { classId, ageGroupId } = req.params;
        const weightClassId = req.body?.weight_class_id ? String(req.body.weight_class_id).trim() : null;
        const seniCategoryId = req.body?.seni_category_id ? String(req.body.seni_category_id).trim() : null;

        const ageGroup = await AgeGroup.findOne({
            where: { id: ageGroupId, ...(classId ? { class_id: classId } : {}) },
            include: [{ model: Class, as: "class", where: { admin_id: req.user.id } }],
        });
        if (!ageGroup) {
            return res.status(404).json({ status: 404, message: "Golongan umur tidak ditemukan di kelas ini." });
        }

        const isTanding = ageGroup.class?.class_type === "Tanding";
        const isSeni = ageGroup.class?.class_type === "Seni";

        if (weightClassId && !isTanding) {
            return res.status(400).json({ status: 400, message: "Kelas berat badan hanya berlaku untuk kelas Tanding." });
        }
        if (seniCategoryId && !isSeni) {
            return res.status(400).json({ status: 400, message: "Kategori TGR hanya berlaku untuk kelas Seni." });
        }

        let weightClass = null;
        if (weightClassId) {
            weightClass = await WeightClass.findOne({
                where: { id: weightClassId, age_group_id: ageGroupId, class_id: ageGroup.class_id },
            });
            if (!weightClass) {
                return res.status(404).json({
                    status: 404,
                    message: "Kelas berat badan tidak ditemukan di golongan umur ini.",
                });
            }
        }

        let seniCategory = null;
        if (seniCategoryId) {
            seniCategory = await SeniCategory.findOne({
                where: { id: seniCategoryId, age_group_id: ageGroupId, class_id: ageGroup.class_id },
            });
            if (!seniCategory) {
                return res.status(404).json({
                    status: 404,
                    message: "Kategori TGR tidak ditemukan di golongan umur ini.",
                });
            }
        }

        const rawIds = req.body?.user_ids ?? (req.body?.user_id ? [req.body.user_id] : []);
        const userIds = [...new Set([].concat(rawIds).filter(Boolean))];
        if (userIds.length === 0) {
            return res.status(400).json({ status: 400, message: "Pilih minimal satu pengguna." });
        }

        const users = await User.findAll({
            where: { id: { [Op.in]: userIds }, role: "User" },
            attributes: ["id", "username", "activation_status"],
        });
        if (users.length !== userIds.length) {
            return res.status(404).json({ status: 404, message: "Sebagian pengguna tidak ditemukan." });
        }

        const inactive = users.filter((u) => u.activation_status === "Inactive");
        if (inactive.length > 0) {
            return res.status(400).json({
                status: 400,
                message: `Pengguna berstatus nonaktif tidak dapat didaftarkan: ${inactive.map((u) => u.username).join(", ")}.`,
            });
        }

        const existingRows = await ClassMember.findAll({
            where: { class_id: ageGroup.class_id, user_id: { [Op.in]: userIds } },
        });
        const existingByUser = new Map(existingRows.map((r) => [r.user_id, r]));

        const changedMembers = [];
        for (const uid of userIds) {
            const existing = existingByUser.get(uid);
            const nextWcId = weightClass?.id ?? null;
            const nextScId = seniCategory?.id ?? null;
            if (existing) {
                if (
                    existing.age_group_id !== ageGroup.id ||
                    (existing.weight_class_id ?? null) !== nextWcId ||
                    (existing.seni_category_id ?? null) !== nextScId
                ) {
                    await existing.update({
                        age_group_id: ageGroup.id,
                        weight_class_id: nextWcId,
                        seni_category_id: nextScId,
                        assigned_by: req.user.id,
                    });
                    changedMembers.push(existing);
                }
            } else {
                const created = await ClassMember.create({
                    class_id: ageGroup.class_id,
                    age_group_id: ageGroup.id,
                    weight_class_id: nextWcId,
                    seni_category_id: nextScId,
                    user_id: uid,
                    assigned_by: req.user.id,
                });
                changedMembers.push(created);
            }
        }

        for (const member of changedMembers) {
            await createNotification({
                userId: member.user_id,
                type: "class_assigned",
                params: {
                    class_id: ageGroup.class_id,
                    class_name: ageGroup.class?.class_name ?? "Kelas",
                    class_type: ageGroup.class?.class_type ?? "",
                    age_group_id: ageGroup.id,
                    age_group_name: ageGroup.age_group_name,
                    weight_class_id: weightClass?.id ?? null,
                    weight_class_name: weightClass
                        ? `${weightClass.weight_class_name} (${Number(weightClass.min_weight_kg)}–${Number(weightClass.max_weight_kg)} kg)`
                        : null,
                    seni_category_id: seniCategory?.id ?? null,
                    seni_category_name: seniCategory?.category_name ?? null,
                },
                dedupeKey: `class_assigned:${ageGroup.id}:${weightClass?.id ?? seniCategory?.id ?? "all"}`,
            }).catch((e) => console.error("[notify] class_assigned gagal:", e.message));
        }

        const detailName = weightClass?.weight_class_name ?? seniCategory?.category_name;
        const suffix = detailName ? ` (${detailName})` : "";
        return res.status(201).json({
            status: 201,
            message: `${userIds.length} pengguna berhasil didaftarkan ke golongan umur ${ageGroup.age_group_name}${suffix}.`,
        });
    } catch (error) {
        return serverError(res, error);
    }
};

export const RemoveClassMember = async (req, res) => {
    try {
        const { classId, userId } = req.params;
        const cls = await Class.findOne({ where: { id: classId, admin_id: req.user.id }, attributes: ["id"] });
        if (!cls) return res.status(404).json({ status: 404, message: "Kelas tidak ditemukan." });
        const deleted = await ClassMember.destroy({ where: { class_id: classId, user_id: userId } });
        if (!deleted) {
            return res.status(404).json({ status: 404, message: "Pengguna tidak terdaftar di kelas ini." });
        }
        return res.status(200).json({ status: 200, message: "Pengguna berhasil dikeluarkan dari kelas." });
    } catch (error) {
        return serverError(res, error);
    }
};

// ============================
// PROGRAM PELATIHAN & JADWAL
// ============================

const computeDefaultEndDate = (periodType, startDate) => {
    const start = dayjs(startDate);
    if (periodType === "Daily") return start.format("YYYY-MM-DD");
    if (periodType === "Weekly") return start.add(6, "day").format("YYYY-MM-DD");
    return start.endOf("month").format("YYYY-MM-DD");
};

export const GetPrograms = async (req, res) => {
    try {
        const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
        const pageSize = Math.min(Math.max(parseInt(req.query.limit, 10) || 12, 1), 50);
        const search = typeof req.query.search === "string" ? req.query.search.trim() : "";
        const classId = typeof req.query.class_id === "string" ? req.query.class_id.trim() : "";
        const periodType = PERIOD_TYPES.includes(req.query.period_type) ? req.query.period_type : null;
        const status = PROGRAM_STATUSES.includes(req.query.status) ? req.query.status : null;
        const isPublicParam = req.query.is_public;
        const isPublicFilter =
            isPublicParam === "true" || isPublicParam === "1"
                ? true
                : isPublicParam === "false" || isPublicParam === "0"
                  ? false
                  : null;

        const where = {
            admin_id: req.user.id,
            ...(search ? { program_name: { [Op.like]: `%${search}%` } } : {}),
            ...(classId ? { class_id: classId } : {}),
            ...(periodType ? { period_type: periodType } : {}),
            ...(status ? { status } : {}),
            ...(isPublicFilter !== null ? { is_public: isPublicFilter } : {}),
        };

        const { count, rows } = await TrainingProgram.findAndCountAll({
            where,
            attributes: {
                include: [
                    [literal("(SELECT COUNT(*) FROM program_schedules WHERE program_schedules.program_id = training_programs.id)"), "scheduleCount"],
                    [literal("(SELECT COUNT(*) FROM program_enrollments WHERE program_enrollments.program_id = training_programs.id AND program_enrollments.status = 'Active')"), "enrollmentCount"],
                ],
            },
            include: [
                { model: Class, as: "class", attributes: ["id", "class_name", "class_type", "class_image"] },
                { model: AgeGroup, as: "age_group", attributes: ["id", "age_group_name"] },
                { model: WeightClass, as: "weight_class", attributes: ["id", "weight_class_name", "min_weight_kg", "max_weight_kg"] },
                { model: SeniCategory, as: "seni_category", attributes: ["id", "category_name"] },
            ],
            order: [["createdAt", "DESC"]],
            limit: pageSize,
            offset: (page - 1) * pageSize,
            distinct: true,
        });

        return res.status(200).json({
            status: 200,
            message: "Berhasil mengambil daftar program pelatihan.",
            data: rows.map((p) => {
                const json = p.toJSON();
                if (json.weight_class) json.weight_class = formatWeight(json.weight_class);
                return json;
            }),
            pagination: {
                page,
                limit: pageSize,
                totalItems: count,
                totalPages: Math.max(Math.ceil(count / pageSize), 1),
            },
        });
    } catch (error) {
        return serverError(res, error);
    }
};

export const CreateProgram = async (req, res) => {
    try {
        const programName = String(req.body?.program_name ?? "").trim();
        const programDescription = req.body?.program_description ? String(req.body.program_description).trim() : null;
        const periodType = String(req.body?.period_type ?? "").trim();
        const startDate = String(req.body?.start_date ?? "").trim();
        const rawEndDate = req.body?.end_date ? String(req.body.end_date).trim() : null;
        const isPublic =
            req.body?.is_public === true ||
            req.body?.is_public === "true" ||
            req.body?.is_public === 1 ||
            req.body?.is_public === "1";
        let classId = req.body?.class_id ? String(req.body.class_id).trim() : null;
        let ageGroupId = req.body?.age_group_id ? String(req.body.age_group_id).trim() : null;
        let weightClassId = req.body?.weight_class_id ? String(req.body.weight_class_id).trim() : null;
        let seniCategoryId = req.body?.seni_category_id ? String(req.body.seni_category_id).trim() : null;

        if (!programName) return res.status(400).json({ status: 400, message: "Nama jurnal wajib diisi." });
        if (!PERIOD_TYPES.includes(periodType)) {
            return res.status(400).json({ status: 400, message: "Periode harus Daily, Weekly, atau Monthly." });
        }
        if (!DATE_RE.test(startDate) || !dayjs(startDate).isValid()) {
            return res.status(400).json({ status: 400, message: "Format tanggal mulai tidak valid (YYYY-MM-DD)." });
        }
        if (!isPublic && !classId) {
            return res.status(400).json({ status: 400, message: "Kelas wajib dipilih untuk jurnal khusus kelas." });
        }

        if (classId) {
            const cls = await Class.findOne({ where: { id: classId, admin_id: req.user.id } });
            if (!cls) return res.status(404).json({ status: 404, message: "Kelas tidak ditemukan." });

            if (weightClassId && cls.class_type !== "Tanding") {
                return res.status(400).json({ status: 400, message: "Kelas berat badan hanya berlaku untuk kelas Tanding." });
            }
            if (seniCategoryId && cls.class_type !== "Seni") {
                return res.status(400).json({ status: 400, message: "Kategori TGR hanya berlaku untuk kelas Seni." });
            }

            if (ageGroupId) {
                const ag = await AgeGroup.findOne({ where: { id: ageGroupId, class_id: classId } });
                if (!ag) {
                    return res.status(404).json({ status: 404, message: "Golongan umur tidak ditemukan di kelas yang dipilih." });
                }
            }

            if (weightClassId) {
                const wc = await WeightClass.findOne({
                    where: {
                        id: weightClassId,
                        class_id: classId,
                        ...(ageGroupId ? { age_group_id: ageGroupId } : {}),
                    },
                });
                if (!wc) {
                    return res.status(404).json({
                        status: 404,
                        message: "Kelas berat badan tidak ditemukan pada kelas / golongan umur yang dipilih.",
                    });
                }
                if (!ageGroupId) ageGroupId = wc.age_group_id;
            }

            if (seniCategoryId) {
                const sc = await SeniCategory.findOne({
                    where: {
                        id: seniCategoryId,
                        class_id: classId,
                        ...(ageGroupId ? { age_group_id: ageGroupId } : {}),
                    },
                });
                if (!sc) {
                    return res.status(404).json({
                        status: 404,
                        message: "Kategori TGR tidak ditemukan pada kelas / golongan umur yang dipilih.",
                    });
                }
                if (!ageGroupId) ageGroupId = sc.age_group_id;
            }
        } else {
            ageGroupId = null;
            weightClassId = null;
            seniCategoryId = null;
        }

        const endDate = rawEndDate || computeDefaultEndDate(periodType, startDate);
        if (!DATE_RE.test(endDate) || !dayjs(endDate).isValid()) {
            return res.status(400).json({ status: 400, message: "Format tanggal selesai tidak valid (YYYY-MM-DD)." });
        }
        if (dayjs(endDate).isBefore(dayjs(startDate), "day")) {
            return res.status(400).json({ status: 400, message: "Tanggal selesai harus sama atau setelah tanggal mulai." });
        }
        if (periodType === "Daily" && endDate !== startDate) {
            return res.status(400).json({ status: 400, message: "Program harian harus memiliki tanggal mulai dan selesai yang sama." });
        }

        const created = await TrainingProgram.create({
            program_name: programName,
            program_description: programDescription,
            period_type: periodType,
            start_date: startDate,
            end_date: endDate,
            class_id: classId,
            age_group_id: ageGroupId,
            weight_class_id: weightClassId,
            seni_category_id: seniCategoryId,
            is_public: isPublic,
            status: "Draft",
            admin_id: req.user.id,
        });

        return res.status(201).json({
            status: 201,
            message: "Program pelatihan berhasil dibuat.",
            data: created,
        });
    } catch (error) {
        return serverError(res, error);
    }
};

export const GetProgramById = async (req, res) => {
    try {
        const { programId } = req.params;
        const program = await TrainingProgram.findOne({
            where: { id: programId, admin_id: req.user.id },
            include: [
                { model: Class, as: "class", attributes: ["id", "class_name", "class_type", "class_image"] },
                { model: AgeGroup, as: "age_group", attributes: ["id", "age_group_name"] },
                { model: WeightClass, as: "weight_class", attributes: ["id", "weight_class_name", "min_weight_kg", "max_weight_kg"] },
                { model: SeniCategory, as: "seni_category", attributes: ["id", "category_name"] },
                {
                    model: ProgramSchedule,
                    as: "schedules",
                    include: [
                        {
                            model: Training,
                            as: "training",
                            attributes: ["id", "training_name", "training_image", "estimated_minutes"],
                        },
                    ],
                },
                {
                    model: ProgramEnrollment,
                    as: "enrollments",
                    include: [
                        {
                            model: User,
                            as: "user",
                            attributes: ["id", "username", "image", "activation_status"],
                            include: [{ model: Email, as: "email", attributes: ["email"] }],
                        },
                    ],
                },
            ],
        });

        if (!program) {
            return res.status(404).json({ status: 404, message: "Program pelatihan tidak ditemukan." });
        }

        const json = program.toJSON();
        if (json.weight_class) json.weight_class = formatWeight(json.weight_class);

        const attendanceRows = await SessionAttendance.findAll({
            where: { program_id: programId },
            attributes: ["id", "program_schedule_id", "user_id", "status", "notes", "marked_at"],
            raw: true,
        });
        const attendanceBySchedule = new Map();
        for (const a of attendanceRows) {
            if (!attendanceBySchedule.has(a.program_schedule_id)) {
                attendanceBySchedule.set(a.program_schedule_id, []);
            }
            attendanceBySchedule.get(a.program_schedule_id).push({
                id: a.id,
                user_id: a.user_id,
                status: a.status,
                notes: a.notes ?? null,
                marked_at: a.marked_at,
            });
        }

        json.schedules = (json.schedules ?? [])
            .sort((a, b) => {
                if (a.schedule_date !== b.schedule_date) return a.schedule_date.localeCompare(b.schedule_date);
                return (SLOT_ORDER[a.slot] ?? 9) - (SLOT_ORDER[b.slot] ?? 9);
            })
            .map((s) => {
                const attendances = attendanceBySchedule.get(s.id) ?? [];
                const summary = { Hadir: 0, Izin: 0, Sakit: 0, Alfa: 0 };
                for (const att of attendances) {
                    if (summary[att.status] !== undefined) summary[att.status] += 1;
                }
                return {
                    ...s,
                    start_time: String(s.start_time).slice(0, 5),
                    end_time: String(s.end_time).slice(0, 5),
                    attendances,
                    attendanceSummary: summary,
                };
            });

        json.enrollments = (json.enrollments ?? []).map((e) => ({
            id: e.id,
            user_id: e.user_id,
            status: e.status,
            username: e.user?.username ?? null,
            email: e.user?.email?.email ?? null,
            image: e.user?.image ?? null,
            activation_status: e.user?.activation_status ?? "Active",
            enrolledAt: e.createdAt,
        }));

        return res.status(200).json({
            status: 200,
            message: "Berhasil mengambil detail program pelatihan.",
            data: json,
        });
    } catch (error) {
        return serverError(res, error);
    }
};

export const UpdateProgram = async (req, res) => {
    try {
        const { programId } = req.params;
        const program = await TrainingProgram.findOne({
            where: { id: programId, admin_id: req.user.id },
            include: [{ model: Class, as: "class", attributes: ["id", "class_type"] }],
        });
        if (!program) {
            return res.status(404).json({ status: 404, message: "Jurnal kepelatihan tidak ditemukan." });
        }

        const programName = req.body?.program_name !== undefined ? String(req.body.program_name).trim() : program.program_name;
        const programDescription =
            req.body?.program_description !== undefined
                ? req.body.program_description
                    ? String(req.body.program_description).trim()
                    : null
                : program.program_description;
        const periodType = req.body?.period_type !== undefined ? String(req.body.period_type).trim() : program.period_type;
        const startDate = req.body?.start_date !== undefined ? String(req.body.start_date).trim() : program.start_date;
        const endDate = req.body?.end_date !== undefined ? String(req.body.end_date).trim() : program.end_date;

        const nextIsPublic =
            req.body?.is_public !== undefined
                ? req.body.is_public === true ||
                  req.body.is_public === "true" ||
                  req.body.is_public === 1 ||
                  req.body.is_public === "1"
                : Boolean(program.is_public);
        let nextClassId =
            req.body?.class_id !== undefined
                ? req.body.class_id
                    ? String(req.body.class_id).trim()
                    : null
                : program.class_id;

        if (!nextIsPublic && !nextClassId) {
            return res.status(400).json({ status: 400, message: "Kelas wajib dipilih untuk jurnal khusus kelas." });
        }

        let targetClassType = program.class?.class_type ?? null;
        if (nextClassId && nextClassId !== program.class_id) {
            const cls = await Class.findOne({ where: { id: nextClassId, admin_id: req.user.id }, attributes: ["id", "class_type"] });
            if (!cls) return res.status(404).json({ status: 404, message: "Kelas tidak ditemukan." });
            targetClassType = cls.class_type;
        }

        let nextAgeGroupId =
            req.body?.age_group_id !== undefined
                ? req.body.age_group_id
                    ? String(req.body.age_group_id).trim()
                    : null
                : program.age_group_id;
        let nextWeightClassId =
            req.body?.weight_class_id !== undefined
                ? req.body.weight_class_id
                    ? String(req.body.weight_class_id).trim()
                    : null
                : program.weight_class_id;
        let nextSeniCategoryId =
            req.body?.seni_category_id !== undefined
                ? req.body.seni_category_id
                    ? String(req.body.seni_category_id).trim()
                    : null
                : program.seni_category_id;

        if (!nextClassId) {
            nextAgeGroupId = null;
            nextWeightClassId = null;
            nextSeniCategoryId = null;
        }

        if (!programName) return res.status(400).json({ status: 400, message: "Nama program wajib diisi." });
        if (!PERIOD_TYPES.includes(periodType)) return res.status(400).json({ status: 400, message: "Periode tidak valid." });
        if (!DATE_RE.test(startDate) || !DATE_RE.test(endDate)) {
            return res.status(400).json({ status: 400, message: "Format tanggal tidak valid." });
        }
        if (dayjs(endDate).isBefore(dayjs(startDate), "day")) {
            return res.status(400).json({ status: 400, message: "Tanggal selesai harus sama atau setelah tanggal mulai." });
        }

        if (nextWeightClassId && targetClassType !== "Tanding") {
            return res.status(400).json({ status: 400, message: "Kelas berat badan hanya berlaku untuk kelas Tanding." });
        }
        if (nextSeniCategoryId && targetClassType !== "Seni") {
            return res.status(400).json({ status: 400, message: "Kategori TGR hanya berlaku untuk kelas Seni." });
        }

        if (nextClassId && nextAgeGroupId) {
            const ag = await AgeGroup.findOne({ where: { id: nextAgeGroupId, class_id: nextClassId } });
            if (!ag) {
                return res.status(404).json({ status: 404, message: "Golongan umur tidak ditemukan di kelas program ini." });
            }
        } else {
            nextWeightClassId = null;
            nextSeniCategoryId = null;
        }

        if (nextClassId && nextWeightClassId) {
            const wc = await WeightClass.findOne({
                where: {
                    id: nextWeightClassId,
                    class_id: nextClassId,
                    ...(nextAgeGroupId ? { age_group_id: nextAgeGroupId } : {}),
                },
            });
            if (!wc) {
                return res.status(404).json({
                    status: 404,
                    message: "Kelas berat badan tidak ditemukan pada golongan umur program ini.",
                });
            }
            if (!nextAgeGroupId) nextAgeGroupId = wc.age_group_id;
        }

        if (nextClassId && nextSeniCategoryId) {
            const sc = await SeniCategory.findOne({
                where: {
                    id: nextSeniCategoryId,
                    class_id: nextClassId,
                    ...(nextAgeGroupId ? { age_group_id: nextAgeGroupId } : {}),
                },
            });
            if (!sc) {
                return res.status(404).json({
                    status: 404,
                    message: "Kategori TGR tidak ditemukan pada golongan umur program ini.",
                });
            }
            if (!nextAgeGroupId) nextAgeGroupId = sc.age_group_id;
        }

        await program.update({
            program_name: programName,
            program_description: programDescription,
            period_type: periodType,
            start_date: startDate,
            end_date: endDate,
            class_id: nextClassId,
            age_group_id: nextAgeGroupId,
            weight_class_id: nextWeightClassId,
            seni_category_id: nextSeniCategoryId,
            is_public: nextIsPublic,
        });

        return res.status(200).json({
            status: 200,
            message: "Program pelatihan berhasil diperbarui.",
            data: program,
        });
    } catch (error) {
        return serverError(res, error);
    }
};

export const DeleteProgram = async (req, res) => {
    try {
        const { programId } = req.params;
        const program = await TrainingProgram.findOne({ where: { id: programId, admin_id: req.user.id } });
        if (!program) {
            return res.status(404).json({ status: 404, message: "Jurnal kepelatihan tidak ditemukan." });
        }
        await program.destroy();
        return res.status(200).json({ status: 200, message: "Jurnal kepelatihan berhasil dihapus." });
    } catch (error) {
        return serverError(res, error);
    }
};

export const UpdateProgramStatus = async (req, res) => {
    try {
        const { programId } = req.params;
        const status = req.body?.status ?? (req.path.endsWith("/publish") ? "Published" : null);
        if (!PROGRAM_STATUSES.includes(status)) {
            return res.status(400).json({ status: 400, message: "Status jurnal harus Draft, Published, atau Archived." });
        }

        const program = await TrainingProgram.findOne({ where: { id: programId, admin_id: req.user.id } });
        if (!program) {
            return res.status(404).json({ status: 404, message: "Jurnal kepelatihan tidak ditemukan." });
        }

        if (status === "Published") {
            const scheduleCount = await ProgramSchedule.count({ where: { program_id: programId } });
            if (scheduleCount === 0) {
                return res.status(400).json({
                    status: 400,
                    message: "Program belum memiliki jadwal latihan. Tambahkan minimal 1 jadwal sebelum menerbitkan.",
                });
            }
        }

        await program.update({ status });
        const label = status === "Published" ? "diterbitkan" : status === "Archived" ? "diarsipkan" : "disimpan sebagai draf";
        return res.status(200).json({
            status: 200,
            message: `Program pelatihan berhasil ${label}.`,
            data: program,
        });
    } catch (error) {
        return serverError(res, error);
    }
};

export const SaveProgramSchedules = async (req, res) => {
    try {
        const { programId } = req.params;
        const program = await TrainingProgram.findOne({ where: { id: programId, admin_id: req.user.id } });
        if (!program) {
            return res.status(404).json({ status: 404, message: "Jurnal kepelatihan tidak ditemukan." });
        }

        const rawSchedules = Array.isArray(req.body?.schedules) ? req.body.schedules : null;
        if (!rawSchedules) {
            return res.status(400).json({ status: 400, message: "Daftar jadwal (schedules) wajib berupa array." });
        }

        const seenSlotPerDay = new Set();
        const byDate = new Map();
        const trainingIds = new Set();
        const normalized = [];

        for (let i = 0; i < rawSchedules.length; i++) {
            const item = rawSchedules[i];
            const date = String(item?.schedule_date ?? "").trim();
            const slot = String(item?.slot ?? "").trim();
            const startTime = normalizeTime(item?.start_time);
            const endTime = normalizeTime(item?.end_time);
            const trainingId = String(item?.training_id ?? "").trim();
            const notes = item?.notes ? String(item.notes).trim().slice(0, 255) : null;
            const sessionFocus = item?.session_focus ? String(item.session_focus).trim().slice(0, 255) : null;
            const coachEvaluation = item?.coach_evaluation ? String(item.coach_evaluation).trim().slice(0, 2000) : null;

            if (!DATE_RE.test(date) || !dayjs(date).isValid()) {
                return res.status(400).json({ status: 400, message: `Baris #${i + 1}: Format tanggal tidak valid (YYYY-MM-DD).` });
            }
            if (date < program.start_date || date > program.end_date) {
                return res.status(400).json({
                    status: 400,
                    message: `Tanggal ${date} di luar rentang program (${program.start_date} s.d. ${program.end_date}).`,
                });
            }
            if (dayjs(date).day() === 0) {
                return res.status(400).json({
                    status: 400,
                    message: `Hari Minggu (${date}) adalah hari libur dan tidak dapat dijadwalkan latihan.`,
                });
            }
            if (!SLOTS.includes(slot)) {
                return res.status(400).json({ status: 400, message: `Slot waktu harus Pagi, Siang, atau Sore.` });
            }
            const daySlotKey = `${date}::${slot}`;
            if (seenSlotPerDay.has(daySlotKey)) {
                return res.status(400).json({ status: 400, message: `Slot ${slot} pada tanggal ${date} tidak boleh ganda.` });
            }
            seenSlotPerDay.add(daySlotKey);

            if (!startTime || !endTime) {
                return res.status(400).json({ status: 400, message: `Jam mulai dan selesai pada ${date} (${slot}) harus berformat HH:mm.` });
            }
            if (timeToSeconds(endTime) <= timeToSeconds(startTime)) {
                return res.status(400).json({ status: 400, message: `Jam selesai harus lebih besar dari jam mulai pada ${date} (${slot}).` });
            }
            if (!trainingId) {
                return res.status(400).json({ status: 400, message: `Latihan wajib dipilih pada ${date} (${slot}).` });
            }

            trainingIds.add(trainingId);
            const entry = {
                schedule_date: date,
                slot,
                start_time: startTime,
                end_time: endTime,
                training_id: trainingId,
                notes,
                session_focus: sessionFocus,
                coach_evaluation: coachEvaluation,
            };
            normalized.push(entry);
            if (!byDate.has(date)) byDate.set(date, []);
            byDate.get(date).push(entry);
        }

        for (const [date, items] of byDate.entries()) {
            const sorted = [...items].sort((a, b) => SLOT_ORDER[a.slot] - SLOT_ORDER[b.slot]);
            for (let j = 1; j < sorted.length; j++) {
                const prev = sorted[j - 1];
                const curr = sorted[j];
                if (timeToSeconds(prev.end_time) > timeToSeconds(curr.start_time)) {
                    return res.status(400).json({
                        status: 400,
                        message: `Jam slot ${prev.slot} (${prev.start_time.slice(0, 5)}–${prev.end_time.slice(0, 5)}) dan ${curr.slot} (${curr.start_time.slice(0, 5)}–${curr.end_time.slice(0, 5)}) pada ${date} bertabrakan atau tidak berurutan.`,
                    });
                }
            }
        }

        if (trainingIds.size > 0) {
            const foundTrainings = await Training.findAll({
                where: { id: { [Op.in]: [...trainingIds] }, admin_id: req.user.id },
                attributes: ["id"],
                raw: true,
            });
            if (foundTrainings.length !== trainingIds.size) {
                return res.status(404).json({ status: 404, message: "Sebagian latihan yang dipilih tidak ditemukan." });
            }
        }

        await db.transaction(async (t) => {
            const existing = await ProgramSchedule.findAll({ where: { program_id: programId }, transaction: t });
            const existingMap = new Map(existing.map((e) => [`${e.schedule_date}::${e.slot}`, e]));
            const incomingKeys = new Set(normalized.map((n) => `${n.schedule_date}::${n.slot}`));

            const toDelete = existing.filter((e) => !incomingKeys.has(`${e.schedule_date}::${e.slot}`)).map((e) => e.id);
            if (toDelete.length > 0) {
                await ProgramSchedule.destroy({ where: { id: { [Op.in]: toDelete } }, transaction: t });
            }

            for (const row of normalized) {
                const key = `${row.schedule_date}::${row.slot}`;
                const match = existingMap.get(key);
                if (match) {
                    await match.update(
                        {
                            start_time: row.start_time,
                            end_time: row.end_time,
                            training_id: row.training_id,
                            notes: row.notes,
                            session_focus: row.session_focus,
                            coach_evaluation: row.coach_evaluation,
                        },
                        { transaction: t }
                    );
                } else {
                    await ProgramSchedule.create({ program_id: programId, ...row }, { transaction: t });
                }
            }
        });

        const updated = await ProgramSchedule.findAll({
            where: { program_id: programId },
            include: [{ model: Training, as: "training", attributes: ["id", "training_name", "training_image", "estimated_minutes"] }],
            order: [
                ["schedule_date", "ASC"],
                ["start_time", "ASC"],
            ],
        });

        return res.status(200).json({
            status: 200,
            message: "Jadwal program berhasil disimpan.",
            data: updated,
        });
    } catch (error) {
        return serverError(res, error);
    }
};

export const EnrollProgramUsers = async (req, res) => {
    try {
        const { programId } = req.params;
        const program = await TrainingProgram.findOne({
            where: { id: programId, admin_id: req.user.id },
            include: [
                { model: Class, as: "class", attributes: ["id", "class_name", "class_type"] },
                { model: AgeGroup, as: "age_group", attributes: ["id", "age_group_name"] },
                { model: WeightClass, as: "weight_class", attributes: ["id", "weight_class_name", "min_weight_kg", "max_weight_kg"] },
                { model: SeniCategory, as: "seni_category", attributes: ["id", "category_name"] },
            ],
        });
        if (!program) {
            return res.status(404).json({ status: 404, message: "Program pelatihan tidak ditemukan." });
        }

        const rawIds = req.body?.user_ids ?? (req.body?.user_id ? [req.body.user_id] : []);
        const userIds = [...new Set([].concat(rawIds).filter(Boolean))];
        if (userIds.length === 0) {
            return res.status(400).json({ status: 400, message: "Pilih minimal satu pengguna." });
        }

        const users = await User.findAll({
            where: { id: { [Op.in]: userIds }, role: "User" },
            attributes: ["id", "username", "activation_status"],
        });
        if (users.length !== userIds.length) {
            return res.status(404).json({ status: 404, message: "Sebagian pengguna tidak ditemukan." });
        }

        const inactive = users.filter((u) => u.activation_status === "Inactive");
        if (inactive.length > 0) {
            return res.status(400).json({
                status: 400,
                message: `Pengguna berstatus nonaktif tidak dapat didaftarkan: ${inactive.map((u) => u.username).join(", ")}.`,
            });
        }

        // Untuk jurnal umum (is_public), siapa pun yang berstatus aktif dapat didaftarkan.
        if (!program.is_public) {
            const membershipWhere = {
                class_id: program.class_id,
                user_id: { [Op.in]: userIds },
                ...(program.age_group_id ? { age_group_id: program.age_group_id } : {}),
                ...(program.weight_class_id ? { weight_class_id: program.weight_class_id } : {}),
                ...(program.seni_category_id ? { seni_category_id: program.seni_category_id } : {}),
            };
            const memberships = await ClassMember.findAll({ where: membershipWhere, attributes: ["user_id"], raw: true });
            const memberSet = new Set(memberships.map((m) => m.user_id));
            const nonMembers = users.filter((u) => !memberSet.has(u.id));
            if (nonMembers.length > 0) {
                return res.status(400).json({
                    status: 400,
                    message: `Pengguna berikut belum terdaftar di kelas/golongan umur/kategori program ini: ${nonMembers.map((u) => u.username).join(", ")}.`,
                });
            }
        }

        const existingRows = await ProgramEnrollment.findAll({
            where: { program_id: programId, user_id: { [Op.in]: userIds } },
        });
        const existingMap = new Map(existingRows.map((r) => [r.user_id, r]));

        const newlyActive = [];
        for (const uid of userIds) {
            const existing = existingMap.get(uid);
            if (existing) {
                if (existing.status !== "Active") {
                    await existing.update({ status: "Active", assigned_by: req.user.id });
                    newlyActive.push(existing);
                }
            } else {
                const created = await ProgramEnrollment.create({
                    program_id: programId,
                    user_id: uid,
                    assigned_by: req.user.id,
                    status: "Active",
                });
                newlyActive.push(created);
            }
        }

        for (const enrollment of newlyActive) {
            await createNotification({
                userId: enrollment.user_id,
                type: "program_assigned",
                params: {
                    program_id: program.id,
                    program_name: program.program_name,
                    class_name: program.class?.class_name ?? "",
                    age_group_name: program.age_group?.age_group_name ?? "",
                    weight_class_name: program.weight_class?.weight_class_name ?? "",
                    seni_category_name: program.seni_category?.category_name ?? "",
                },
                dedupeKey: `program_assigned:${enrollment.id}`,
            }).catch((e) => console.error("[notify] program_assigned gagal:", e.message));
        }

        return res.status(201).json({
            status: 201,
            message: `${userIds.length} pengguna berhasil didaftarkan ke program "${program.program_name}".`,
        });
    } catch (error) {
        return serverError(res, error);
    }
};

export const RemoveProgramEnrollment = async (req, res) => {
    try {
        const { programId, userId } = req.params;
        const program = await TrainingProgram.findOne({ where: { id: programId, admin_id: req.user.id }, attributes: ["id"] });
        if (!program) {
            return res.status(404).json({ status: 404, message: "Jurnal kepelatihan tidak ditemukan." });
        }
        const deleted = await ProgramEnrollment.destroy({ where: { program_id: programId, user_id: userId } });
        if (!deleted) {
            return res.status(404).json({ status: 404, message: "Pengguna tidak terdaftar di program ini." });
        }
        return res.status(200).json({ status: 200, message: "Pendaftaran pengguna pada program berhasil dibatalkan." });
    } catch (error) {
        return serverError(res, error);
    }
};

const ATTENDANCE_STATUSES = ["Hadir", "Izin", "Sakit", "Alfa"];

const csvCell = (val) => {
    if (val === null || val === undefined) return '""';
    const str = String(val).replace(/\r?\n/g, " ");
    return `"${str.replace(/"/g, '""')}"`;
};

const toCsvRow = (cols) => cols.map(csvCell).join(",");

// PUT /api/admin/programs/:programId/schedules/:scheduleId/attendances
export const SaveSessionAttendances = async (req, res) => {
    try {
        const { programId, scheduleId } = req.params;
        const adminId = req.user.id;

        const [program, schedule] = await Promise.all([
            TrainingProgram.findOne({ where: { id: programId, admin_id: adminId }, attributes: ["id"], raw: true }),
            ProgramSchedule.findOne({ where: { id: scheduleId, program_id: programId }, attributes: ["id"], raw: true }),
        ]);

        if (!program) {
            return res.status(404).json({ status: 404, message: "Jurnal kepelatihan tidak ditemukan." });
        }
        if (!schedule) {
            return res.status(404).json({ status: 404, message: "Sesi jadwal tidak ditemukan pada jurnal ini." });
        }

        const rawItems = Array.isArray(req.body?.items) ? req.body.items : null;
        if (!rawItems) {
            return res.status(400).json({ status: 400, message: "Daftar absensi (items) harus berupa array." });
        }

        const enrolledRows = await ProgramEnrollment.findAll({
            where: { program_id: programId, status: "Active" },
            attributes: ["user_id"],
            raw: true,
        });
        const enrolledSet = new Set(enrolledRows.map((e) => e.user_id));

        const cleanMap = new Map();
        for (const item of rawItems) {
            const uid = typeof item?.user_id === "string" ? item.user_id.trim() : "";
            if (!uid || !enrolledSet.has(uid)) continue;
            const status = typeof item?.status === "string" ? item.status.trim() : "";
            if (!status) {
                cleanMap.set(uid, { remove: true });
                continue;
            }
            if (!ATTENDANCE_STATUSES.includes(status)) {
                return res.status(400).json({
                    status: 400,
                    message: `Status kehadiran harus salah satu dari: ${ATTENDANCE_STATUSES.join(", ")}.`,
                });
            }
            const notes =
                typeof item?.notes === "string" && item.notes.trim() ? item.notes.trim().slice(0, 255) : null;
            cleanMap.set(uid, { remove: false, status, notes });
        }

        const targetUserIds = [...cleanMap.keys()];
        if (targetUserIds.length > 0) {
            await db.transaction(async (t) => {
                const existing = await SessionAttendance.findAll({
                    where: { program_schedule_id: scheduleId, user_id: { [Op.in]: targetUserIds } },
                    transaction: t,
                });
                const existingMap = new Map(existing.map((row) => [row.user_id, row]));
                const now = new Date();

                for (const [uid, entry] of cleanMap.entries()) {
                    const current = existingMap.get(uid);
                    if (entry.remove) {
                        if (current) await current.destroy({ transaction: t });
                    } else if (current) {
                        await current.update(
                            { status: entry.status, notes: entry.notes, admin_id: adminId, marked_at: now },
                            { transaction: t }
                        );
                    } else {
                        await SessionAttendance.create(
                            {
                                program_id: programId,
                                program_schedule_id: scheduleId,
                                user_id: uid,
                                admin_id: adminId,
                                status: entry.status,
                                notes: entry.notes,
                                marked_at: now,
                            },
                            { transaction: t }
                        );
                    }
                }
            });
        }

        const updated = await SessionAttendance.findAll({
            where: { program_schedule_id: scheduleId },
            attributes: ["id", "program_schedule_id", "user_id", "status", "notes", "marked_at"],
            raw: true,
        });

        return res.status(200).json({
            status: 200,
            message: "Absensi kehadiran sesi berhasil disimpan.",
            data: updated,
        });
    } catch (error) {
        return serverError(res, error);
    }
};

// POST /api/admin/programs/:programId/duplicate
export const DuplicateProgram = async (req, res) => {
    try {
        const { programId } = req.params;
        const adminId = req.user.id;

        const source = await TrainingProgram.findOne({
            where: { id: programId, admin_id: adminId },
            include: [
                { model: ProgramSchedule, as: "schedules" },
                { model: ProgramEnrollment, as: "enrollments", where: { status: "Active" }, required: false },
            ],
        });

        if (!source) {
            return res.status(404).json({ status: 404, message: "Jurnal kepelatihan tidak ditemukan." });
        }

        let newStartDate = typeof req.body?.start_date === "string" ? req.body.start_date.trim() : "";
        if (!newStartDate) {
            let candidate = dayjs(source.end_date).add(1, "day");
            if (candidate.day() === 0) candidate = candidate.add(1, "day");
            newStartDate = candidate.format("YYYY-MM-DD");
        } else if (!DATE_RE.test(newStartDate) || !dayjs(newStartDate).isValid()) {
            return res.status(400).json({ status: 400, message: "Format tanggal mulai tidak valid (YYYY-MM-DD)." });
        } else if (dayjs(newStartDate).day() === 0) {
            newStartDate = dayjs(newStartDate).add(1, "day").format("YYYY-MM-DD");
        }

        const spanDays = Math.max(dayjs(source.end_date).diff(dayjs(source.start_date), "day"), 0);
        let newEndDate = dayjs(newStartDate).add(spanDays, "day").format("YYYY-MM-DD");
        if (source.period_type === "Daily") {
            newEndDate = newStartDate;
        }

        const customName = typeof req.body?.program_name === "string" ? req.body.program_name.trim() : "";
        const newName = (customName || `${source.program_name} (Salinan)`).slice(0, 120);
        const copyEnrollments = req.body?.copy_enrollments !== false;

        const sourceSchedules = (source.schedules ?? []).sort((a, b) => {
            if (a.schedule_date !== b.schedule_date) return a.schedule_date.localeCompare(b.schedule_date);
            return (SLOT_ORDER[a.slot] ?? 9) - (SLOT_ORDER[b.slot] ?? 9);
        });

        const occupiedKeys = new Set();
        const mappedSchedules = [];
        for (const s of sourceSchedules) {
            const offset = dayjs(s.schedule_date).diff(dayjs(source.start_date), "day");
            let d = dayjs(newStartDate).add(offset, "day");
            if (d.day() === 0) d = d.add(1, "day");
            while (occupiedKeys.has(`${d.format("YYYY-MM-DD")}:${s.slot}`) || d.day() === 0) {
                d = d.add(1, "day");
                if (d.day() === 0) d = d.add(1, "day");
            }
            const dateStr = d.format("YYYY-MM-DD");
            occupiedKeys.add(`${dateStr}:${s.slot}`);
            if (dateStr > newEndDate && source.period_type !== "Daily") {
                newEndDate = dateStr;
            }
            mappedSchedules.push({
                schedule_date: dateStr,
                slot: s.slot,
                start_time: s.start_time,
                end_time: s.end_time,
                training_id: s.training_id,
                notes: s.notes ?? null,
                session_focus: s.session_focus ?? null,
                coach_evaluation: null,
            });
        }

        const activeEnrollments = copyEnrollments ? source.enrollments ?? [] : [];

        const created = await db.transaction(async (t) => {
            const prog = await TrainingProgram.create(
                {
                    program_name: newName,
                    program_description: source.program_description ?? null,
                    period_type: source.period_type,
                    start_date: newStartDate,
                    end_date: newEndDate,
                    class_id: source.class_id,
                    age_group_id: source.age_group_id,
                    weight_class_id: source.weight_class_id,
                    seni_category_id: source.seni_category_id,
                    is_public: Boolean(source.is_public),
                    status: "Draft",
                    admin_id: adminId,
                },
                { transaction: t }
            );

            if (mappedSchedules.length > 0) {
                await ProgramSchedule.bulkCreate(
                    mappedSchedules.map((ms) => ({ ...ms, program_id: prog.id })),
                    { transaction: t }
                );
            }

            if (activeEnrollments.length > 0) {
                const uniqueUserIds = [...new Set(activeEnrollments.map((e) => e.user_id))];
                await ProgramEnrollment.bulkCreate(
                    uniqueUserIds.map((uid) => ({
                        program_id: prog.id,
                        user_id: uid,
                        assigned_by: adminId,
                        status: "Active",
                    })),
                    { transaction: t }
                );
            }

            return prog;
        });

        return res.status(201).json({
            status: 201,
            message: `Jurnal berhasil disalin menjadi "${created.program_name}" (Draf).`,
            data: created,
            schedulesCopied: mappedSchedules.length,
            enrollmentsCopied: activeEnrollments.length,
        });
    } catch (error) {
        return serverError(res, error);
    }
};

// GET /api/admin/programs/:programId/export
export const ExportProgramCsv = async (req, res) => {
    try {
        const { programId } = req.params;
        const adminId = req.user.id;

        const program = await TrainingProgram.findOne({
            where: { id: programId, admin_id: adminId },
            include: [
                { model: Class, as: "class", attributes: ["id", "class_name", "class_type"] },
                { model: AgeGroup, as: "age_group", attributes: ["id", "age_group_name"] },
                { model: WeightClass, as: "weight_class", attributes: ["id", "weight_class_name", "min_weight_kg", "max_weight_kg"] },
                { model: SeniCategory, as: "seni_category", attributes: ["id", "category_name"] },
                {
                    model: ProgramSchedule,
                    as: "schedules",
                    include: [{ model: Training, as: "training", attributes: ["id", "training_name"] }],
                },
                {
                    model: ProgramEnrollment,
                    as: "enrollments",
                    include: [
                        {
                            model: User,
                            as: "user",
                            attributes: ["id", "username"],
                            include: [{ model: Email, as: "email", attributes: ["email"] }],
                        },
                    ],
                },
            ],
        });

        if (!program) {
            return res.status(404).json({ status: 404, message: "Jurnal kepelatihan tidak ditemukan." });
        }

        const [attendances, completions] = await Promise.all([
            SessionAttendance.findAll({
                where: { program_id: programId },
                attributes: ["program_schedule_id", "user_id", "status", "notes"],
                raw: true,
            }),
            UserCompletedTraining.findAll({
                where: { program_id: programId },
                attributes: ["program_schedule_id", "user_id", "review_status"],
                raw: true,
            }),
        ]);

        const json = program.toJSON();
        const schedules = (json.schedules ?? []).sort((a, b) => {
            if (a.schedule_date !== b.schedule_date) return a.schedule_date.localeCompare(b.schedule_date);
            return (SLOT_ORDER[a.slot] ?? 9) - (SLOT_ORDER[b.slot] ?? 9);
        });
        const enrollments = json.enrollments ?? [];

        const scheduleAttendance = new Map();
        const userAttendance = new Map();
        for (const a of attendances) {
            if (!scheduleAttendance.has(a.program_schedule_id)) {
                scheduleAttendance.set(a.program_schedule_id, { Hadir: 0, Izin: 0, Sakit: 0, Alfa: 0 });
            }
            const sa = scheduleAttendance.get(a.program_schedule_id);
            if (sa[a.status] !== undefined) sa[a.status] += 1;

            if (!userAttendance.has(a.user_id)) {
                userAttendance.set(a.user_id, { Hadir: 0, Izin: 0, Sakit: 0, Alfa: 0 });
            }
            const ua = userAttendance.get(a.user_id);
            if (ua[a.status] !== undefined) ua[a.status] += 1;
        }

        const scheduleCompCount = new Map();
        const userCompStats = new Map();
        for (const c of completions) {
            if (c.program_schedule_id) {
                scheduleCompCount.set(c.program_schedule_id, (scheduleCompCount.get(c.program_schedule_id) ?? 0) + 1);
            }
            if (!userCompStats.has(c.user_id)) {
                userCompStats.set(c.user_id, { total: 0, approved: 0, revision: 0 });
            }
            const ucs = userCompStats.get(c.user_id);
            ucs.total += 1;
            if (c.review_status === "Approved") ucs.approved += 1;
            if (c.review_status === "NeedsRevision") ucs.revision += 1;
        }

        const scopeLabel = json.is_public && !json.class?.class_name
            ? "Jurnal Umum (Terbuka)"
            : [
                  json.is_public ? "Umum" : null,
                  json.class?.class_name,
                  json.age_group?.age_group_name,
                  json.weight_class ? `${json.weight_class.weight_class_name} (${json.weight_class.min_weight_kg}-${json.weight_class.max_weight_kg} kg)` : null,
                  json.seni_category?.category_name,
              ]
                  .filter(Boolean)
                  .join(" - ");

        const lines = [
            toCsvRow(["REKAP JURNAL KEPELATIHAN SIPEDI TAPAK SUCI"]),
            toCsvRow(["Nama Jurnal", json.program_name]),
            toCsvRow(["Periode", json.period_type]),
            toCsvRow(["Rentang Tanggal", `${json.start_date} s.d. ${json.end_date}`]),
            toCsvRow(["Kategori Kelas", scopeLabel || "-"]),
            toCsvRow(["Status", json.status]),
            toCsvRow(["Total Sesi", schedules.length]),
            toCsvRow(["Total Peserta", enrollments.length]),
            "",
            toCsvRow(["DAFTAR SESI & EVALUASI PELATIH"]),
            toCsvRow([
                "Tanggal",
                "Sesi",
                "Jam",
                "Materi Latihan",
                "Fokus / Target Sesi",
                "Catatan Jadwal",
                "Evaluasi Pelatih",
                "Hadir",
                "Izin",
                "Sakit",
                "Alfa",
                "Laporan Atlet Masuk",
            ]),
        ];

        for (const s of schedules) {
            const sa = scheduleAttendance.get(s.id) ?? { Hadir: 0, Izin: 0, Sakit: 0, Alfa: 0 };
            lines.push(
                toCsvRow([
                    s.schedule_date,
                    s.slot,
                    `${String(s.start_time).slice(0, 5)}-${String(s.end_time).slice(0, 5)}`,
                    s.training?.training_name ?? "-",
                    s.session_focus ?? "-",
                    s.notes ?? "-",
                    s.coach_evaluation ?? "-",
                    sa.Hadir,
                    sa.Izin,
                    sa.Sakit,
                    sa.Alfa,
                    scheduleCompCount.get(s.id) ?? 0,
                ])
            );
        }

        lines.push("");
        lines.push(toCsvRow(["REKAP KEHADIRAN & SETORAN PESERTA"]));
        lines.push(
            toCsvRow([
                "Nama Atlet",
                "Email",
                "Status Peserta",
                "Hadir",
                "Izin",
                "Sakit",
                "Alfa",
                "Total Sesi Selesai",
                "Disetujui",
                "Perlu Perbaikan",
            ])
        );

        for (const e of enrollments) {
            const ua = userAttendance.get(e.user_id) ?? { Hadir: 0, Izin: 0, Sakit: 0, Alfa: 0 };
            const ucs = userCompStats.get(e.user_id) ?? { total: 0, approved: 0, revision: 0 };
            lines.push(
                toCsvRow([
                    e.user?.username ?? "Atlet",
                    e.user?.email?.email ?? "-",
                    e.status,
                    ua.Hadir,
                    ua.Izin,
                    ua.Sakit,
                    ua.Alfa,
                    ucs.total,
                    ucs.approved,
                    ucs.revision,
                ])
            );
        }

        const safeSlug = String(json.program_name || "jurnal")
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, "-")
            .replace(/^-|-$/g, "")
            .slice(0, 50) || "jurnal";

        res.setHeader("Content-Type", "text/csv; charset=utf-8");
        res.setHeader("Content-Disposition", `attachment; filename="rekap-${safeSlug}.csv"`);
        return res.status(200).send(`\uFEFF${lines.join("\r\n")}`);
    } catch (error) {
        return serverError(res, error);
    }
};
