import UserTrainingList from "../models/UserTrainingList.js";
import UserExerciseProgress from "../models/UserExercisesList.js";
import Exercises from "../models/Excercises.js";
import Training from "../models/TrainingModel.js";
import UserCompletedTraining from "../models/UserCompletedTraining.js";
import User from "../models/UsersModel.js";
import Email from "../models/EmailsModel.js";
import Class from "../models/ClassModel.js";
import AgeGroup from "../models/AgeGroupModel.js";
import WeightClass from "../models/WeightClassModel.js";
import SeniCategory from "../models/SeniCategoryModel.js";
import ClassMember from "../models/ClassMemberModel.js";
import TrainingProgram from "../models/TrainingProgramModel.js";
import ProgramSchedule from "../models/ProgramScheduleModel.js";
import ProgramEnrollment from "../models/ProgramEnrollmentModel.js";
import SessionAttendance from "../models/SessionAttendanceModel.js";
import { notifyTrainingMilestone } from "../utils/AdminNotificationService.js";
import utc from "dayjs/plugin/utc.js";
import timezone from "dayjs/plugin/timezone.js";
import { fn, col, Op } from "sequelize";
import { getUserStats, estimateMinutes } from "../utils/StatsHelper.js";
import { getAthleteCoachIds } from "../utils/CoachScopeHelper.js";
import dayjs from "dayjs";
import { notifyTrainingCompleted } from "../utils/NotificationService.js";
import db from "../config/db.js";
import cloudinary from "../config/cloudinary.js";
import { deleteFromCloudinary } from "../utils/CloudinaryHelper.js";
import { MAX_VIDEO_SIZE, checkFileSize } from "../utils/FileValidator.js";

const PROOF_FOLDER = "bukti-absensi";
const MAX_PROOF_IMAGE_SIZE = 10 * 1024 * 1024; // 10 MB
const ALLOWED_PROOF_IMAGES = ["image/jpg", "image/jpeg", "image/png", "image/webp", "image/heic", "image/heif"];
const ALLOWED_PROOF_VIDEOS = ["video/mp4", "video/quicktime", "video/webm", "video/x-m4v", "video/3gpp", "video/mpeg"];

const pickSingleFile = (raw) => (Array.isArray(raw) ? raw[0] : raw) ?? null;

const uploadProofImage = (file) =>
    cloudinary.uploader.upload(file.tempFilePath, {
        folder: PROOF_FOLDER,
        resource_type: "image",
        ...(["image/heic", "image/heif"].includes(file.mimetype) ? { format: "jpg" } : {}),
    });

const uploadProofVideo = (file) =>
    new Promise((resolve, reject) => {
        cloudinary.uploader.upload_large(
            file.tempFilePath,
            {
                folder: PROOF_FOLDER,
                resource_type: "video",
                chunk_size: 6_000_000,
                ...(file.mimetype === "video/quicktime" ? { format: "mp4" } : {}),
            },
            (error, result) => (error ? reject(error) : resolve(result))
        );
    });

const finalizeCompletedTraining = async ({ userId, trainingId, training, proof = {}, athleteNotes = null }) => {
    const trainingList = await UserTrainingList.findOne({
        where: { training_id: trainingId, user_id: userId, status: "In progress" },
    });
    const durationSeconds = trainingList?.elapsed_seconds ?? 0;

    await UserTrainingList.destroy({ where: { training_id: trainingId, user_id: userId, status: "In progress" } });
    let resolvedAdminId = training.admin_id ?? null;
    if (!resolvedAdminId && trainingList?.program_id) {
        const prog = await TrainingProgram.findByPk(trainingList.program_id, { attributes: ["admin_id"], raw: true });
        resolvedAdminId = prog?.admin_id ?? null;
    }
    if (!resolvedAdminId) {
        const athlete = await User.findByPk(userId, { attributes: ["registered_by"], raw: true });
        resolvedAdminId = athlete?.registered_by ?? null;
    }
    const completed = await UserCompletedTraining.create({
        user_id: userId,
        admin_id: resolvedAdminId,
        training_id: trainingId,
        training_name: training.training_name,
        training_image: training.training_image,
        program_id: trainingList?.program_id ?? null,
        program_schedule_id: trainingList?.program_schedule_id ?? null,
        duration_seconds: durationSeconds,
        proof_image_url: proof.imageUrl ?? null,
        proof_image_id: proof.imageId ?? null,
        proof_video_url: proof.videoUrl ?? null,
        proof_video_id: proof.videoId ?? null,
        athlete_notes: athleteNotes,
    });

    notifyTrainingMilestone({ trainingId, trainingName: training.training_name, adminId: completed.admin_id });
    await UserExerciseProgress.destroy({ where: { user_id: userId } });
    notifyTrainingCompleted({ userId, trainingName: training.training_name });

    return completed;
};

dayjs.extend(utc);
dayjs.extend(timezone);
const TZ = "Asia/Jakarta";

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const MONTH_RE = /^\d{4}-(0[1-9]|1[0-2])$/;

const getTrainingIdParam = (req) => req.params.trainingId ?? req.params.martialArtId;

const SLOT_ORDER = { Pagi: 1, Siang: 2, Sore: 3 };

// GET /me/profile  -> nama, email, kelas & kategori
export const GetMeProfile = async (req, res) => {
    try {
        const userId = req.user.id;
        const [user, emailRow, memberships] = await Promise.all([
            User.findByPk(userId, { attributes: ["id", "username", "role", "activation_status", "image", "registered_by"] }),
            Email.findOne({ where: { uid: userId }, attributes: ["email"] }),
            ClassMember.findAll({
                where: { user_id: userId },
                include: [
                    { model: Class, as: "class", attributes: ["id", "class_name", "class_type", "class_image"] },
                    { model: AgeGroup, as: "age_group", attributes: ["id", "age_group_name", "age_group_image"] },
                    { model: WeightClass, as: "weight_class", attributes: ["id", "weight_class_name", "min_weight_kg", "max_weight_kg"] },
                    { model: SeniCategory, as: "seni_category", attributes: ["id", "category_name"] },
                ],
                order: [["createdAt", "ASC"]],
            }),
        ]);

        if (!user) {
            return res.status(404).json({ status: 404, message: "Data pengguna tidak ditemukan." });
        }

        const coach = user.registered_by
            ? await User.findByPk(user.registered_by, { attributes: ["id", "username"], raw: true })
            : null;

        return res.status(200).json({
            status: 200,
            message: "Berhasil mengambil data diri pengguna.",
            data: {
                id: user.id,
                name: user.username,
                username: user.username,
                email: emailRow?.email ?? null,
                image: user.image,
                activation_status: user.activation_status,
                coach: coach ? { id: coach.id, name: coach.username } : null,
                classes: memberships.map((m) => ({
                    id: m.id,
                    class_id: m.class_id,
                    class: m.class?.class_name ?? null,
                    type: m.class?.class_type ?? null,
                    class_image: m.class?.class_image ?? null,
                    age_group_id: m.age_group_id,
                    age_group: m.age_group?.age_group_name ?? null,
                    weight_class_id: m.weight_class_id ?? null,
                    weight_class: m.weight_class?.weight_class_name ?? null,
                    min_weight_kg: m.weight_class ? Number(m.weight_class.min_weight_kg) : null,
                    max_weight_kg: m.weight_class ? Number(m.weight_class.max_weight_kg) : null,
                    seni_category_id: m.seni_category_id ?? null,
                    seni_category: m.seni_category?.category_name ?? null,
                })),
            },
        });
    } catch (error) {
        console.error("Internal server 500 error!", error);
        return res.status(500).json({ status: 500, message: "Terjadi kesalahan pada server." });
    }
};

// GET /me/programs -> program yang diikuti user (Published & enrollment Active)
export const GetMyPrograms = async (req, res) => {
    try {
        const userId = req.user.id;
        const today = dayjs().tz(TZ).format("YYYY-MM-DD");

        const enrollments = await ProgramEnrollment.findAll({
            where: { user_id: userId, status: "Active" },
            include: [
                {
                    model: TrainingProgram,
                    as: "program",
                    where: { status: "Published" },
                    include: [
                        { model: Class, as: "class", attributes: ["id", "class_name", "class_type", "class_image"] },
                        { model: AgeGroup, as: "age_group", attributes: ["id", "age_group_name"] },
                        { model: WeightClass, as: "weight_class", attributes: ["id", "weight_class_name", "min_weight_kg", "max_weight_kg"] },
                        { model: SeniCategory, as: "seni_category", attributes: ["id", "category_name"] },
                        {
                            model: ProgramSchedule,
                            as: "schedules",
                            required: false,
                            include: [
                                {
                                    model: Training,
                                    as: "training",
                                    attributes: ["id", "training_name", "training_image", "estimated_minutes"],
                                },
                            ],
                        },
                    ],
                },
            ],
            order: [["createdAt", "DESC"]],
        });

        const data = enrollments.map((e) => {
            const p = e.program;
            const schedules = [...(p.schedules ?? [])].sort((a, b) => {
                if (a.schedule_date !== b.schedule_date) return a.schedule_date.localeCompare(b.schedule_date);
                return (SLOT_ORDER[a.slot] ?? 9) - (SLOT_ORDER[b.slot] ?? 9);
            });
            const todaySchedules = schedules.filter((s) => s.schedule_date === today);

            return {
                enrollment_id: e.id,
                id: p.id,
                program_name: p.program_name,
                program_description: p.program_description,
                period_type: p.period_type,
                start_date: p.start_date,
                end_date: p.end_date,
                status: p.status,
                is_public: Boolean(p.is_public),
                class: p.class ?? null,
                age_group: p.age_group ?? null,
                weight_class: p.weight_class
                    ? {
                          id: p.weight_class.id,
                          weight_class_name: p.weight_class.weight_class_name,
                          min_weight_kg: Number(p.weight_class.min_weight_kg),
                          max_weight_kg: Number(p.weight_class.max_weight_kg),
                      }
                    : null,
                seni_category: p.seni_category ?? null,
                total_schedules: schedules.length,
                today_schedules: todaySchedules.map((s) => ({
                    id: s.id,
                    schedule_date: s.schedule_date,
                    slot: s.slot,
                    start_time: String(s.start_time).slice(0, 5),
                    end_time: String(s.end_time).slice(0, 5),
                    notes: s.notes,
                    training: s.training ?? null,
                })),
            };
        });

        return res.status(200).json({
            status: 200,
            message: "Berhasil mengambil daftar program pelatihan.",
            data,
        });
    } catch (error) {
        console.error("Internal server 500 error!", error);
        return res.status(500).json({ status: 500, message: "Terjadi kesalahan pada server." });
    }
};

// GET /me/public-programs -> semua jurnal kepelatihan umum (Published & is_public = true) yang dapat diikuti siapa pun
export const GetPublicPrograms = async (req, res) => {
    try {
        const userId = req.user.id;
        const search = typeof req.query.search === "string" ? req.query.search.trim() : "";

        const where = {
            status: "Published",
            is_public: true,
            ...(search ? { program_name: { [Op.like]: `%${search}%` } } : {}),
        };

        const [programs, myEnrollments] = await Promise.all([
            TrainingProgram.findAll({
                where,
                include: [
                    { model: User, as: "admin", attributes: ["id", "username"] },
                    { model: Class, as: "class", attributes: ["id", "class_name", "class_type", "class_image"] },
                    { model: AgeGroup, as: "age_group", attributes: ["id", "age_group_name"] },
                    { model: WeightClass, as: "weight_class", attributes: ["id", "weight_class_name", "min_weight_kg", "max_weight_kg"] },
                    { model: SeniCategory, as: "seni_category", attributes: ["id", "category_name"] },
                    { model: ProgramSchedule, as: "schedules", attributes: ["id"], required: false },
                ],
                order: [["createdAt", "DESC"]],
            }),
            ProgramEnrollment.findAll({
                where: { user_id: userId, status: "Active" },
                attributes: ["program_id", "id"],
                raw: true,
            }),
        ]);

        const enrolledMap = new Map(myEnrollments.map((e) => [e.program_id, e.id]));

        const programIds = programs.map((p) => p.id);
        const enrollmentCounts = programIds.length
            ? await ProgramEnrollment.findAll({
                  where: { program_id: { [Op.in]: programIds }, status: "Active" },
                  attributes: ["program_id", [fn("COUNT", col("id")), "total"]],
                  group: ["program_id"],
                  raw: true,
              })
            : [];
        const countMap = new Map(enrollmentCounts.map((r) => [r.program_id, Number(r.total)]));

        const data = programs.map((p) => ({
            id: p.id,
            program_name: p.program_name,
            program_description: p.program_description,
            period_type: p.period_type,
            start_date: p.start_date,
            end_date: p.end_date,
            status: p.status,
            is_public: true,
            coach: p.admin ? { id: p.admin.id, name: p.admin.username } : null,
            class: p.class ?? null,
            age_group: p.age_group ?? null,
            weight_class: p.weight_class
                ? {
                      id: p.weight_class.id,
                      weight_class_name: p.weight_class.weight_class_name,
                      min_weight_kg: Number(p.weight_class.min_weight_kg),
                      max_weight_kg: Number(p.weight_class.max_weight_kg),
                  }
                : null,
            seni_category: p.seni_category ?? null,
            total_schedules: p.schedules?.length ?? 0,
            enrollment_count: countMap.get(p.id) ?? 0,
            is_enrolled: enrolledMap.has(p.id),
            enrollment_id: enrolledMap.get(p.id) ?? null,
        }));

        return res.status(200).json({
            status: 200,
            message: "Berhasil mengambil daftar jurnal kepelatihan umum.",
            data,
        });
    } catch (error) {
        console.error("Internal server 500 error!", error);
        return res.status(500).json({ status: 500, message: "Terjadi kesalahan pada server." });
    }
};

// POST /me/programs/:programId/enroll -> pesilat mendaftar mandiri ke jurnal umum
export const EnrollPublicProgram = async (req, res) => {
    try {
        const userId = req.user.id;
        const { programId } = req.params;

        const program = await TrainingProgram.findOne({
            where: { id: programId, status: "Published", is_public: true },
            include: [
                { model: Class, as: "class", attributes: ["id", "class_name", "class_type"] },
                { model: AgeGroup, as: "age_group", attributes: ["id", "age_group_name"] },
            ],
        });

        if (!program) {
            return res.status(404).json({
                status: 404,
                message: "Jurnal umum tidak ditemukan atau belum diterbitkan.",
            });
        }

        const existing = await ProgramEnrollment.findOne({
            where: { program_id: programId, user_id: userId },
        });

        let enrollment;
        let createdNew = false;
        if (existing) {
            if (existing.status === "Active") {
                return res.status(200).json({
                    status: 200,
                    message: "Anda sudah terdaftar di jurnal ini.",
                    data: existing,
                });
            }
            await existing.update({ status: "Active", assigned_by: userId });
            enrollment = existing;
            createdNew = true;
        } else {
            enrollment = await ProgramEnrollment.create({
                program_id: programId,
                user_id: userId,
                assigned_by: userId,
                status: "Active",
            });
            createdNew = true;
        }

        if (createdNew) {
            const { createNotification } = await import("../utils/NotificationService.js");
            await createNotification({
                userId,
                type: "program_self_enrolled",
                params: {
                    program_id: program.id,
                    program_name: program.program_name,
                    class_name: program.class?.class_name ?? "",
                },
                dedupeKey: `program_self_enrolled:${enrollment.id}`,
            }).catch((e) => console.error("[notify] program_self_enrolled gagal:", e.message));
        }

        return res.status(201).json({
            status: 201,
            message: `Berhasil mendaftar ke jurnal "${program.program_name}".`,
            data: enrollment,
        });
    } catch (error) {
        console.error("Internal server 500 error!", error);
        return res.status(500).json({ status: 500, message: "Terjadi kesalahan pada server." });
    }
};

// GET /me/programs/:programId/schedules -> jadwal sesi program (mendukung pratinjau jurnal umum sebelum enroll)
export const GetMyProgramSchedules = async (req, res) => {
    try {
        const userId = req.user.id;
        const { programId } = req.params;

        const enrollment = await ProgramEnrollment.findOne({
            where: { user_id: userId, program_id: programId, status: "Active" },
            include: [
                {
                    model: TrainingProgram,
                    as: "program",
                    where: { status: "Published" },
                    include: [
                        { model: User, as: "admin", attributes: ["id", "username"] },
                        { model: Class, as: "class", attributes: ["id", "class_name", "class_type"] },
                        { model: AgeGroup, as: "age_group", attributes: ["id", "age_group_name"] },
                        { model: WeightClass, as: "weight_class", attributes: ["id", "weight_class_name", "min_weight_kg", "max_weight_kg"] },
                        { model: SeniCategory, as: "seni_category", attributes: ["id", "category_name"] },
                    ],
                },
            ],
        });

        let program = enrollment?.program ?? null;
        const isEnrolled = Boolean(enrollment);

        if (!program) {
            program = await TrainingProgram.findOne({
                where: { id: programId, status: "Published", is_public: true },
                include: [
                    { model: User, as: "admin", attributes: ["id", "username"] },
                    { model: Class, as: "class", attributes: ["id", "class_name", "class_type"] },
                    { model: AgeGroup, as: "age_group", attributes: ["id", "age_group_name"] },
                    { model: WeightClass, as: "weight_class", attributes: ["id", "weight_class_name", "min_weight_kg", "max_weight_kg"] },
                    { model: SeniCategory, as: "seni_category", attributes: ["id", "category_name"] },
                ],
            });
        }

        if (!program) {
            return res.status(404).json({ status: 404, message: "Jurnal kepelatihan tidak ditemukan atau belum diikuti." });
        }

        const [schedules, completedRows, attendanceRows] = await Promise.all([
            ProgramSchedule.findAll({
                where: { program_id: programId },
                include: [
                    {
                        model: Training,
                        as: "training",
                        attributes: ["id", "training_name", "training_description", "training_image", "estimated_minutes"],
                        include: [{ model: Exercises, as: "exercises", attributes: ["id"] }],
                    },
                ],
                order: [
                    ["schedule_date", "ASC"],
                    ["start_time", "ASC"],
                ],
            }),
            UserCompletedTraining.findAll({
                where: { user_id: userId, program_id: programId },
                attributes: ["program_schedule_id", "review_status", "coach_feedback", "reviewed_at", "createdAt"],
                order: [["createdAt", "DESC"]],
                raw: true,
            }),
            SessionAttendance.findAll({
                where: { user_id: userId, program_id: programId },
                attributes: ["program_schedule_id", "status", "notes", "marked_at"],
                raw: true,
            }),
        ]);

        const completedScheduleIds = new Set(completedRows.map((c) => c.program_schedule_id).filter(Boolean));
        const reviewBySchedule = new Map();
        for (const c of completedRows) {
            if (c.program_schedule_id && !reviewBySchedule.has(c.program_schedule_id)) {
                reviewBySchedule.set(c.program_schedule_id, {
                    review_status: c.review_status ?? "Pending",
                    coach_feedback: c.coach_feedback ?? null,
                    reviewed_at: c.reviewed_at ?? null,
                });
            }
        }
        const attendanceBySchedule = new Map(
            attendanceRows.map((a) => [
                a.program_schedule_id,
                { status: a.status, notes: a.notes ?? null, marked_at: a.marked_at },
            ])
        );

        const formatted = schedules
            .sort((a, b) => {
                if (a.schedule_date !== b.schedule_date) return a.schedule_date.localeCompare(b.schedule_date);
                return (SLOT_ORDER[a.slot] ?? 9) - (SLOT_ORDER[b.slot] ?? 9);
            })
            .map((s) => ({
                id: s.id,
                program_id: s.program_id,
                schedule_date: s.schedule_date,
                slot: s.slot,
                start_time: String(s.start_time).slice(0, 5),
                end_time: String(s.end_time).slice(0, 5),
                notes: s.notes,
                session_focus: s.session_focus ?? null,
                coach_evaluation: s.coach_evaluation ?? null,
                completed: completedScheduleIds.has(s.id),
                latest_review: reviewBySchedule.get(s.id) ?? null,
                my_attendance: attendanceBySchedule.get(s.id) ?? null,
                training: s.training
                    ? {
                          id: s.training.id,
                          training_name: s.training.training_name,
                          training_description: s.training.training_description,
                          training_image: s.training.training_image,
                          estimated_minutes: s.training.estimated_minutes,
                          exercise_count: s.training.exercises?.length ?? 0,
                      }
                    : null,
            }));

        return res.status(200).json({
            status: 200,
            message: "Berhasil mengambil jadwal jurnal kepelatihan.",
            data: {
                program,
                is_enrolled: isEnrolled,
                schedules: formatted,
            },
        });
    } catch (error) {
        console.error("Internal server 500 error!", error);
        return res.status(500).json({ status: 500, message: "Terjadi kesalahan pada server." });
    }
};

// GET /me/schedules/today -> semua jadwal sesi hari ini dari seluruh program aktif user
export const GetMyTodaySchedules = async (req, res) => {
    try {
        const userId = req.user.id;
        const today = dayjs().tz(TZ).format("YYYY-MM-DD");

        const enrollments = await ProgramEnrollment.findAll({
            where: { user_id: userId, status: "Active" },
            attributes: ["program_id"],
            raw: true,
        });
        const programIds = enrollments.map((e) => e.program_id);
        if (programIds.length === 0) {
            return res.status(200).json({ status: 200, message: "Belum ada jadwal latihan hari ini.", data: [] });
        }

        const [schedules, completedRows] = await Promise.all([
            ProgramSchedule.findAll({
                where: { program_id: { [Op.in]: programIds }, schedule_date: today },
                include: [
                    {
                        model: TrainingProgram,
                        as: "program",
                        where: { status: "Published" },
                        attributes: ["id", "program_name", "period_type"],
                        include: [
                            { model: Class, as: "class", attributes: ["id", "class_name", "class_type"] },
                            { model: AgeGroup, as: "age_group", attributes: ["id", "age_group_name"] },
                            { model: WeightClass, as: "weight_class", attributes: ["id", "weight_class_name", "min_weight_kg", "max_weight_kg"] },
                            { model: SeniCategory, as: "seni_category", attributes: ["id", "category_name"] },
                        ],
                    },
                    {
                        model: Training,
                        as: "training",
                        attributes: ["id", "training_name", "training_image", "estimated_minutes"],
                        include: [{ model: Exercises, as: "exercises", attributes: ["id"] }],
                    },
                ],
                order: [["start_time", "ASC"]],
            }),
            UserCompletedTraining.findAll({
                where: { user_id: userId, program_id: { [Op.in]: programIds } },
                attributes: ["program_schedule_id", "review_status", "coach_feedback", "reviewed_at", "createdAt"],
                order: [["createdAt", "DESC"]],
                raw: true,
            }),
        ]);

        const scheduleIds = schedules.map((s) => s.id);
        const attendanceRows = scheduleIds.length
            ? await SessionAttendance.findAll({
                  where: { user_id: userId, program_schedule_id: { [Op.in]: scheduleIds } },
                  attributes: ["program_schedule_id", "status", "notes", "marked_at"],
                  raw: true,
              })
            : [];
        const attendanceBySchedule = new Map(
            attendanceRows.map((a) => [
                a.program_schedule_id,
                { status: a.status, notes: a.notes ?? null, marked_at: a.marked_at },
            ])
        );

        const completedIds = new Set(completedRows.map((c) => c.program_schedule_id).filter(Boolean));
        const reviewBySchedule = new Map();
        for (const c of completedRows) {
            if (c.program_schedule_id && !reviewBySchedule.has(c.program_schedule_id)) {
                reviewBySchedule.set(c.program_schedule_id, {
                    review_status: c.review_status ?? "Pending",
                    coach_feedback: c.coach_feedback ?? null,
                    reviewed_at: c.reviewed_at ?? null,
                });
            }
        }
        const data = schedules
            .sort((a, b) => (SLOT_ORDER[a.slot] ?? 9) - (SLOT_ORDER[b.slot] ?? 9))
            .map((s) => ({
                id: s.id,
                program_id: s.program_id,
                program_name: s.program?.program_name ?? null,
                class_name: s.program?.class?.class_name ?? null,
                class_type: s.program?.class?.class_type ?? null,
                age_group_name: s.program?.age_group?.age_group_name ?? null,
                weight_class_name: s.program?.weight_class?.weight_class_name ?? null,
                seni_category_name: s.program?.seni_category?.category_name ?? null,
                schedule_date: s.schedule_date,
                slot: s.slot,
                start_time: String(s.start_time).slice(0, 5),
                end_time: String(s.end_time).slice(0, 5),
                notes: s.notes,
                session_focus: s.session_focus ?? null,
                coach_evaluation: s.coach_evaluation ?? null,
                completed: completedIds.has(s.id),
                latest_review: reviewBySchedule.get(s.id) ?? null,
                my_attendance: attendanceBySchedule.get(s.id) ?? null,
                training: s.training
                    ? {
                          id: s.training.id,
                          training_name: s.training.training_name,
                          training_image: s.training.training_image,
                          estimated_minutes: s.training.estimated_minutes,
                          exercise_count: s.training.exercises?.length ?? 0,
                      }
                    : null,
            }));

        return res.status(200).json({
            status: 200,
            message: "Berhasil mengambil jadwal latihan hari ini.",
            data,
        });
    } catch (error) {
        console.error("Internal server 500 error!", error);
        return res.status(500).json({ status: 500, message: "Terjadi kesalahan pada server." });
    }
};

export const AddTrainingTime = async (req, res) => {
    try {
        const id = req.user.id;
        const trainingId = getTrainingIdParam(req);

        const seconds = Math.min(Math.max(parseInt(req.body?.seconds, 10) || 0, 0), 3600);
        if (seconds === 0) {
            return res.status(200).json({ status: 200, message: "Tidak ada waktu yang ditambahkan." });
        }

        await UserTrainingList.increment(
            { elapsed_seconds: seconds },
            { where: { user_id: id, training_id: trainingId, status: "In progress" } }
        );

        return res.status(200).json({ status: 200, message: "Waktu latihan berhasil disimpan." });
    } catch (error) {
        console.error("Internal server 500 error!", error);
        return res.status(500).json({ status: 500, message: "Terjadi kesalahan pada server." });
    }
};

export const StartTraining = async (req, res) => {
    try {
        const id = req.user.id;

        const trainingExisted = await UserTrainingList.findOne({ where: { user_id: id, status: "In progress" } });
        if (trainingExisted) {
            return res.status(400).json({ status: 400, message: "Selesaikan latihan yang sedang berjalan terlebih dahulu." });
        }

        const trainingId = getTrainingIdParam(req);
        const [coachIds, training] = await Promise.all([
            getAthleteCoachIds(id),
            Training.findOne({ where: { id: trainingId } }),
        ]);
        if (!training || (training.admin_id && !coachIds.includes(training.admin_id))) {
            return res.status(404).json({ status: 404, message: "Latihan tidak ditemukan." });
        }

        const exercises = await Exercises.findAll({ where: { training_id: trainingId } });
        if (exercises.length === 0) {
            return res.status(404).json({
                status: 404,
                message: "Belum ada gerakan pada latihan ini.",
            });
        }

        const programId = req.body?.program_id || null;
        const programScheduleId = req.body?.program_schedule_id || null;

        await db.transaction(async (t) => {
            await UserTrainingList.create(
                {
                    user_id: id,
                    training_id: trainingId,
                    training_name: training.training_name,
                    program_id: programId,
                    program_schedule_id: programScheduleId,
                    status: "In progress",
                },
                { transaction: t }
            );

            const progressData = exercises.map((ex) => ({
                user_id: id,
                exercise_id: ex.id,
                exercise_name: ex.exercise_name,
                exercise_description: ex.exercise_description,
                exercise_image: ex.exercise_image,
                exercise_video: ex.exercise_video,
                repetition: ex.repetition,
                countdown_seconds: ex.countdown_seconds,
                distance: ex.distance,
                status: "In progress",
            }));

            await UserExerciseProgress.bulkCreate(progressData, { transaction: t });
        });

        return res.status(201).json({ status: 201, message: "Selamat berlatih!" });
    } catch (error) {
        console.error("Internal server 500 error!", error);
        return res.status(500).json({ status: 500, message: "Terjadi kesalahan pada server." });
    }
};

export const RestartTraining = async (req, res) => {
    try {
        const id = req.user.id;

        const trainingList = await UserTrainingList.findOne({ where: { user_id: id, status: "In progress" } });
        if (!trainingList) {
            return res.status(404).json({ status: 404, message: "Tidak ada latihan yang sedang berjalan." });
        }

        await db.transaction(async (t) => {
            await UserExerciseProgress.update({ status: "In progress" }, { where: { user_id: id }, transaction: t });
            await UserTrainingList.update({ elapsed_seconds: 0 }, { where: { id: trainingList.id }, transaction: t });
        });

        return res.status(200).json({ status: 200, message: "Latihan berhasil diulang dari awal." });
    } catch (error) {
        console.error("Internal server 500 error!", error);
        return res.status(500).json({ status: 500, message: "Terjadi kesalahan pada server." });
    }
};

export const FinishExercise = async (req, res) => {
    try {
        const id = req.user.id;
        const exerciseId = req.params.exerciseId;

        await UserExerciseProgress.update(
            { status: "Completed" },
            { where: { user_id: id, exercise_id: exerciseId } }
        );

        return res.status(201).json({ status: 201, message: "Gerakan selesai." });
    } catch (error) {
        console.error("Internal server 500 error!", error);
        return res.status(500).json({ status: 500, message: "Terjadi kesalahan pada server." });
    }
};

export const CompleteTraining = async (req, res) => {
    let uploadedImage = null;
    let uploadedVideo = null;

    try {
        const id = req.user.id;
        const trainingId = getTrainingIdParam(req);

        const photoFile = pickSingleFile(req.files?.photo);
        const videoFile = pickSingleFile(req.files?.video);

        if (photoFile) {
            if (!ALLOWED_PROOF_IMAGES.includes(photoFile.mimetype)) {
                return res.status(400).json({
                    status: 400,
                    message: "Tipe foto bukti harus JPG, JPEG, PNG, WEBP, atau HEIC.",
                });
            }
            const sizeError = checkFileSize(photoFile, MAX_PROOF_IMAGE_SIZE, "Foto bukti");
            if (sizeError) return res.status(400).json({ status: 400, message: sizeError });
        }

        if (videoFile) {
            if (!ALLOWED_PROOF_VIDEOS.includes(videoFile.mimetype)) {
                return res.status(400).json({
                    status: 400,
                    message: "Tipe video bukti harus MP4, MOV, atau WEBM.",
                });
            }
            const sizeError = checkFileSize(videoFile, MAX_VIDEO_SIZE, "Video bukti");
            if (sizeError) return res.status(400).json({ status: 400, message: sizeError });
        }

        const training = await Training.findOne({ where: { id: trainingId } });
        if (!training) {
            return res.status(404).json({ status: 404, message: "Latihan tidak ditemukan." });
        }

        const [totalExercise, completedCount, trainingList] = await Promise.all([
            Exercises.count({ where: { training_id: trainingId } }),
            UserExerciseProgress.count({ where: { user_id: id, status: "Completed" } }),
            UserTrainingList.findOne({ where: { training_id: trainingId, user_id: id, status: "In progress" } }),
        ]);

        if (!trainingList && completedCount === 0) {
            return res.status(400).json({
                status: 400,
                message: "Latihan tidak sedang berjalan atau sudah diselesaikan.",
            });
        }

        if (totalExercise === 0 || completedCount < totalExercise) {
            return res.status(400).json({
                status: 400,
                message: "Selesaikan seluruh gerakan sebelum mengakhiri latihan.",
            });
        }

        const [imgRes, vidRes] = await Promise.all([
            photoFile ? uploadProofImage(photoFile) : Promise.resolve(null),
            videoFile ? uploadProofVideo(videoFile) : Promise.resolve(null),
        ]);

        uploadedImage = imgRes;
        uploadedVideo = vidRes;

        const rawNotes = req.body?.athlete_notes;
        const athleteNotes =
            typeof rawNotes === "string" && rawNotes.trim() ? rawNotes.trim().slice(0, 1000) : null;

        const completed = await finalizeCompletedTraining({
            userId: id,
            trainingId,
            training,
            proof: {
                imageUrl: uploadedImage?.secure_url ?? null,
                imageId: uploadedImage?.public_id ?? null,
                videoUrl: uploadedVideo?.secure_url ?? null,
                videoId: uploadedVideo?.public_id ?? null,
            },
            athleteNotes,
        });

        return res.status(201).json({
            status: 201,
            message: "Selamat! Anda telah menyelesaikan seluruh gerakan latihan.",
            data: {
                id: completed.id,
                proof_image_url: completed.proof_image_url,
                proof_video_url: completed.proof_video_url,
                athlete_notes: completed.athlete_notes,
            },
        });
    } catch (error) {
        console.error("Internal server 500 error!", error);
        if (uploadedImage?.public_id || uploadedVideo?.public_id) {
            await deleteFromCloudinary({
                images: uploadedImage?.public_id ? [uploadedImage.public_id] : [],
                videos: uploadedVideo?.public_id ? [uploadedVideo.public_id] : [],
            });
        }
        return res.status(500).json({ status: 500, message: "Terjadi kesalahan pada server." });
    }
};

export const checkCompletionStatus = async (req, res) => {
    try {
        const id = req.user.id;
        const trainingId = getTrainingIdParam(req);

        const training = await Training.findOne({ where: { id: trainingId } });
        if (!training) {
            return res.status(404).json({ status: 404, message: "Latihan tidak ditemukan." });
        }

        const totalExercise = await Exercises.count({ where: { training_id: trainingId } });
        const completedExercise = await UserExerciseProgress.findAll({ where: { user_id: id, status: "Completed" } });

        if (totalExercise > 0 && totalExercise === completedExercise.length) {
            await finalizeCompletedTraining({ userId: id, trainingId, training });
            return res.status(201).json({ status: 201, message: "Selamat! Anda telah menyelesaikan seluruh gerakan latihan." });
        }

        return res.status(200).json({
            status: 200,
            message: `Progres: ${completedExercise.length}/${totalExercise}`,
        });
    } catch (error) {
        console.error("Internal server 500 error!", error);
        return res.status(500).json({ status: 500, message: "Terjadi kesalahan pada server." });
    }
};

export const getAllUserCompletedTraining = async (req, res) => {
    try {
        const id = req.user.id;
        const userCompletedTraining = await UserCompletedTraining.findAll({
            where: { user_id: id },
            attributes: { exclude: ["updatedAt", "user_id"] },
            order: [["createdAt", "DESC"]],
        });

        return res.status(200).json({
            status: 200,
            message: "Berhasil mengambil riwayat latihan selesai.",
            data: userCompletedTraining,
        });
    } catch (error) {
        console.error("Internal server 500 error!", error);
        return res.status(500).json({ status: 500, message: "Terjadi kesalahan pada server." });
    }
};

export const GetHomeStats = async (req, res) => {
    try {
        const stats = await getUserStats(req.user.id);
        return res.status(200).json({
            status: 200,
            message: "Berhasil mengambil statistik beranda.",
            data: { streak: stats.streak, weekly_minutes: stats.thisWeekMinutes },
        });
    } catch (error) {
        console.error("Internal server 500 error!", error);
        return res.status(500).json({ status: 500, message: "Terjadi kesalahan pada server." });
    }
};

export const getAllUserInProgressTraining = async (req, res) => {
    try {
        const id = req.user.id;
        const userInProgressTraining = await UserTrainingList.findOne({
            where: { user_id: id, status: "In progress" },
            attributes: { exclude: ["updatedAt", "user_id"] },
        });

        if (!userInProgressTraining) {
            return res.status(200).json({ status: 200, message: "Belum ada latihan yang sedang berjalan.", data: null });
        }

        const trainingId = userInProgressTraining.training_id;
        const [training, exercises, completedCount] = await Promise.all([
            Training.findOne({ where: { id: trainingId } }),
            Exercises.findAll({ where: { training_id: trainingId } }),
            UserExerciseProgress.count({ where: { user_id: id, status: "Completed" } }),
        ]);

        const InProgressTraining = {
            ...userInProgressTraining.toJSON(),
            training_image: training?.training_image ?? null,
            estimated_minutes: training?.estimated_minutes ?? null,
            exercises,
            total_count: exercises.length,
            completed_count: completedCount,
        };

        return res.status(200).json({
            status: 200,
            message: "Berhasil mengambil latihan yang sedang berjalan.",
            data: InProgressTraining,
        });
    } catch (error) {
        console.error("Internal server 500 error!", error);
        return res.status(500).json({ status: 500, message: "Terjadi kesalahan pada server." });
    }
};

export const getAllUserInProgressExercise = async (req, res) => {
    try {
        const id = req.user.id;
        const userInProgressExercise = await UserExerciseProgress.findAll({
            where: { user_id: id },
            attributes: { exclude: ["updatedAt", "user_id"] },
        });

        return res.status(200).json({
            status: 200,
            message: "Berhasil mengambil daftar progres gerakan.",
            data: userInProgressExercise,
        });
    } catch (error) {
        console.error("Internal server 500 error!", error);
        return res.status(500).json({ status: 500, message: "Terjadi kesalahan pada server." });
    }
};

export const GetReportOverview = async (req, res) => {
    try {
        const id = req.user.id;
        const rawMonth = typeof req.query.month === "string" ? req.query.month : undefined;
        if (rawMonth !== undefined && !MONTH_RE.test(rawMonth)) {
            return res.status(400).json({ status: 400, message: "Format bulan tidak valid, gunakan YYYY-MM." });
        }
        const month = rawMonth ?? dayjs().tz(TZ).format("YYYY-MM");

        const start = dayjs.tz(`${month}-01`, TZ).startOf("month");
        const end = start.endOf("month");

        const rows = await UserCompletedTraining.findAll({
            where: { user_id: id, createdAt: { [Op.between]: [start.toDate(), end.toDate()] } },
            attributes: ["training_id", "duration_seconds", "createdAt"],
            raw: true,
        });

        const days = {};
        for (const r of rows) {
            const key = dayjs(r.createdAt).tz(TZ).format("YYYY-MM-DD");
            days[key] = (days[key] ?? 0) + 1;
        }

        const needEstimate = rows.filter((r) => !(r.duration_seconds > 0));
        let countMap = {};
        if (needEstimate.length > 0) {
            const ids = [...new Set(needEstimate.map((r) => r.training_id))];
            const counts = await Exercises.findAll({
                where: { training_id: { [Op.in]: ids } },
                attributes: ["training_id", [fn("COUNT", col("id")), "total"]],
                group: ["training_id"],
                raw: true,
            });
            countMap = Object.fromEntries(counts.map((c) => [c.training_id, Number(c.total)]));
        }

        const minutes = rows.reduce(
            (sum, r) =>
                sum +
                (r.duration_seconds > 0
                    ? Math.max(1, Math.round(r.duration_seconds / 60))
                    : estimateMinutes(countMap[r.training_id] ?? 0)),
            0
        );

        return res.status(200).json({
            status: 200,
            message: "Berhasil mengambil ringkasan laporan latihan.",
            data: {
                month,
                summary: { sessions: rows.length, minutes, active_days: Object.keys(days).length },
                days,
            },
        });
    } catch (error) {
        console.error("Internal server 500 error!", error);
        return res.status(500).json({ status: 500, message: "Terjadi kesalahan pada server." });
    }
};

export const getAllUserCompletedTrainingByDate = async (req, res) => {
    try {
        const id = req.user.id;
        const date = req.params.date;

        if (!DATE_RE.test(date) || !dayjs(date).isValid()) {
            return res.status(400).json({ status: 400, message: "Format tanggal tidak valid, gunakan YYYY-MM-DD." });
        }

        const startOfDay = dayjs.tz(date, TZ).startOf("day").toDate();
        const endOfDay = dayjs.tz(date, TZ).endOf("day").toDate();

        const userCompletedTraining = await UserCompletedTraining.findAll({
            where: { user_id: id, createdAt: { [Op.between]: [startOfDay, endOfDay] } },
            attributes: { exclude: ["updatedAt", "user_id"] },
            order: [["createdAt", "DESC"]],
        });

        return res.status(200).json({
            status: 200,
            message: "Berhasil mengambil riwayat latihan berdasarkan tanggal.",
            data: userCompletedTraining,
        });
    } catch (error) {
        console.error("Internal server 500 error!", error);
        return res.status(500).json({ status: 500, message: "Terjadi kesalahan pada server." });
    }
};
