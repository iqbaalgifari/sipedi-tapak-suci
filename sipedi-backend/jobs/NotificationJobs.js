import cron from "node-cron";
import dayjs from "dayjs";
import utc from "dayjs/plugin/utc.js";
import timezone from "dayjs/plugin/timezone.js";
import { Op, fn, col } from "sequelize";
import UserTrainingList from "../models/UserTrainingList.js";
import UserExerciseProgress from "../models/UserExercisesList.js";
import UserCompletedTraining from "../models/UserCompletedTraining.js";
import Exercises from "../models/Excercises.js";
import Training from "../models/TrainingModel.js";
import TrainingProgram from "../models/TrainingProgramModel.js";
import ProgramSchedule from "../models/ProgramScheduleModel.js";
import ProgramEnrollment from "../models/ProgramEnrollmentModel.js";
import User from "../models/UsersModel.js";
import { createNotification } from "../utils/NotificationService.js";
import { getUserStats } from "../utils/StatsHelper.js";

dayjs.extend(utc);
dayjs.extend(timezone);

const TZ = "Asia/Jakarta";
const SEND_FROM_HOUR = 8;
const SEND_UNTIL_HOUR = 21;

const UNFINISHED_STAGES = [
    { key: "d1", afterHours: 24 },
    { key: "d3", afterHours: 72 },
];

const MIN_STREAK_AT_RISK = 3;

const insideSendingWindow = () => {
    const hour = dayjs().tz(TZ).hour();
    return hour >= SEND_FROM_HOUR && hour < SEND_UNTIL_HOUR;
};

export const runUnfinishedTrainingReminders = async () => {
    if (!insideSendingWindow()) return;

    const inProgress = await UserTrainingList.findAll({ where: { status: "In progress" }, raw: true });
    if (inProgress.length === 0) return;

    const lastRows = await UserExerciseProgress.findAll({
        where: { user_id: { [Op.in]: inProgress.map((r) => r.user_id) }, status: "Completed" },
        attributes: ["user_id", [fn("MAX", col("updatedAt")), "last_at"]],
        group: ["user_id"],
        raw: true,
    });
    const lastMap = Object.fromEntries(lastRows.map((r) => [r.user_id, r.last_at]));

    for (const row of inProgress) {
        try {
            const startedAt = dayjs(row.createdAt);
            const lastDone = lastMap[row.user_id] ? dayjs(lastMap[row.user_id]) : null;
            const lastActivity = lastDone && lastDone.isAfter(startedAt) ? lastDone : startedAt;

            const idleHours = dayjs().diff(lastActivity, "hour");
            const stage = [...UNFINISHED_STAGES].reverse().find((s) => idleHours >= s.afterHours);
            if (!stage) continue;

            const [total, completed] = await Promise.all([
                Exercises.count({ where: { training_id: row.training_id } }),
                UserExerciseProgress.count({ where: { user_id: row.user_id, status: "Completed" } }),
            ]);

            await createNotification({
                userId: row.user_id,
                type: "unfinished_training",
                params: { training_name: row.training_name, remaining: Math.max(total - completed, 1) },
                dedupeKey: `unfinished:${row.id}:${stage.key}`,
            });
        } catch (error) {
            console.error("[jobs] unfinished reminder gagal untuk user", row.user_id, error.message);
        }
    }
};

export const runStreakAtRiskReminders = async () => {
    const now = dayjs().tz(TZ);
    const todayStart = now.startOf("day");
    const yesterdayStart = todayStart.subtract(1, "day");

    const distinctUsers = (where) =>
        UserCompletedTraining.findAll({
            where,
            attributes: [[fn("DISTINCT", col("user_id")), "user_id"]],
            raw: true,
        });

    const [yesterdayRows, todayRows] = await Promise.all([
        distinctUsers({ createdAt: { [Op.gte]: yesterdayStart.toDate(), [Op.lt]: todayStart.toDate() } }),
        distinctUsers({ createdAt: { [Op.gte]: todayStart.toDate() } }),
    ]);
    const doneToday = new Set(todayRows.map((r) => r.user_id));
    const candidates = yesterdayRows.map((r) => r.user_id).filter((id) => !doneToday.has(id));

    for (const userId of candidates) {
        try {
            const { streak } = await getUserStats(userId);
            if (streak < MIN_STREAK_AT_RISK) continue;

            await createNotification({
                userId,
                type: "streak_at_risk",
                params: { days: streak },
                dedupeKey: `streak_at_risk:${now.format("YYYY-MM-DD")}`,
            });
        } catch (error) {
            console.error("[jobs] streak reminder gagal untuk user", userId, error.message);
        }
    }
};

// Reminder H-1 (19:00 WIB): kirim ringkasan sesi latihan besok ke peserta program aktif
export const runDayBeforeProgramReminders = async () => {
    const tomorrow = dayjs().tz(TZ).add(1, "day").format("YYYY-MM-DD");

    const schedules = await ProgramSchedule.findAll({
        where: { schedule_date: tomorrow },
        include: [
            {
                model: TrainingProgram,
                as: "program",
                where: { status: "Published" },
                attributes: ["id", "program_name"],
                include: [
                    {
                        model: ProgramEnrollment,
                        as: "enrollments",
                        where: { status: "Active" },
                        attributes: ["user_id"],
                        include: [{ model: User, as: "user", where: { activation_status: "Active" }, attributes: ["id"] }],
                    },
                ],
            },
            {
                model: Training,
                as: "training",
                attributes: ["id", "training_name"],
            },
        ],
        order: [["start_time", "ASC"]],
    });

    // Kelompokkan per (userId, programId) supaya tidak spam 3 notifikasi terpisah di H-1
    const grouped = new Map();
    for (const s of schedules) {
        const prog = s.program;
        if (!prog?.enrollments?.length) continue;

        for (const enr of prog.enrollments) {
            const key = `${enr.user_id}::${prog.id}`;
            if (!grouped.has(key)) {
                grouped.set(key, {
                    userId: enr.user_id,
                    programId: prog.id,
                    programName: prog.program_name,
                    sessions: [],
                });
            }
            grouped.get(key).sessions.push(
                `${s.slot} (${String(s.start_time).slice(0, 5)}–${String(s.end_time).slice(0, 5)}) ${s.training?.training_name ?? ""}`.trim()
            );
        }
    }

    for (const item of grouped.values()) {
        try {
            await createNotification({
                userId: item.userId,
                type: "training_reminder_day_before",
                params: {
                    program_id: item.programId,
                    program_name: item.programName,
                    schedule_date: tomorrow,
                    session_count: item.sessions.length,
                    sessions_summary: item.sessions.join(", "),
                },
                dedupeKey: `rem_d1:${item.programId}:${tomorrow}:${item.userId}`,
            });
        } catch (error) {
            console.error("[jobs] reminder H-1 gagal untuk user", item.userId, error.message);
        }
    }
};

// Reminder 1 jam sebelum sesi dimulai (berjalan tiap 2 menit)
export const runOneHourBeforeProgramReminders = async () => {
    const now = dayjs().tz(TZ);
    const todayStr = now.format("YYYY-MM-DD");
    const winStart = now.add(58, "minute");
    const winEnd = now.add(62, "minute");

    const schedules = await ProgramSchedule.findAll({
        where: { schedule_date: todayStr },
        include: [
            {
                model: TrainingProgram,
                as: "program",
                where: { status: "Published" },
                attributes: ["id", "program_name"],
                include: [
                    {
                        model: ProgramEnrollment,
                        as: "enrollments",
                        where: { status: "Active" },
                        attributes: ["user_id"],
                        include: [{ model: User, as: "user", where: { activation_status: "Active" }, attributes: ["id"] }],
                    },
                ],
            },
            {
                model: Training,
                as: "training",
                attributes: ["id", "training_name"],
            },
        ],
    });

    for (const s of schedules) {
        const startStr = `${s.schedule_date} ${String(s.start_time).slice(0, 8)}`;
        const startDt = dayjs.tz(startStr, "YYYY-MM-DD HH:mm:ss", TZ);
        if (!startDt.isValid()) continue;
        if (startDt.isBefore(winStart) || startDt.isAfter(winEnd)) continue;

        const prog = s.program;
        if (!prog?.enrollments?.length) continue;

        for (const enr of prog.enrollments) {
            try {
                await createNotification({
                    userId: enr.user_id,
                    type: "training_reminder_1h",
                    params: {
                        program_id: prog.id,
                        program_name: prog.program_name,
                        schedule_id: s.id,
                        training_id: s.training_id,
                        training_name: s.training?.training_name ?? "Latihan",
                        slot: s.slot,
                        start_time: String(s.start_time).slice(0, 5),
                        end_time: String(s.end_time).slice(0, 5),
                    },
                    dedupeKey: `rem_1h:${s.id}:${enr.user_id}`,
                });
            } catch (error) {
                console.error("[jobs] reminder 1 jam gagal untuk user", enr.user_id, error.message);
            }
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

export const startNotificationJobs = () => {
    if (process.env.ENABLE_JOBS === "false") return;

    cron.schedule("0 * * * *", safely("unfinished-training", runUnfinishedTrainingReminders), { timezone: TZ });
    cron.schedule("0 19 * * *", safely("streak-at-risk", runStreakAtRiskReminders), { timezone: TZ });
    cron.schedule("0 19 * * *", safely("program-day-before", runDayBeforeProgramReminders), { timezone: TZ });
    cron.schedule("*/2 * * * *", safely("program-one-hour-before", runOneHourBeforeProgramReminders), { timezone: TZ });
    console.log("[jobs] Penjadwal notifikasi aktif (WIB)");
};
