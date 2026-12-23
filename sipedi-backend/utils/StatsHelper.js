import dayjs from "dayjs";
import utc from "dayjs/plugin/utc.js";
import timezone from "dayjs/plugin/timezone.js";
import { Op, fn, col } from "sequelize";
import Exercises from "../models/Excercises.js";
import UserCompletedTraining from "../models/UserCompletedTraining.js";

dayjs.extend(utc);
dayjs.extend(timezone);

export const TZ = "Asia/Jakarta";
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
export const MAX_RANGE_DAYS = 31;

export const parseDateRange = (rawStart, rawEnd) => {
    const startInput = typeof rawStart === "string" ? rawStart.trim() : "";
    const endInput = typeof rawEnd === "string" ? rawEnd.trim() : "";

    if (!startInput && !endInput) {
        return { active: false };
    }

    const startStr = startInput || endInput;
    const endStr = endInput || startInput;

    const isValidDay = (str) => {
        if (!DATE_RE.test(str)) return false;
        const d = dayjs.tz(str, TZ);
        return d.isValid() && d.format("YYYY-MM-DD") === str;
    };

    if (!isValidDay(startStr) || !isValidDay(endStr)) {
        return { error: "Format tanggal tidak valid, gunakan YYYY-MM-DD." };
    }

    const startDay = dayjs.tz(startStr, TZ).startOf("day");
    const endDay = dayjs.tz(endStr, TZ).startOf("day");

    if (startDay.isAfter(endDay, "day")) {
        return { error: "Tanggal mulai harus sebelum atau sama dengan tanggal selesai." };
    }

    const daysCount = endDay.diff(startDay, "day") + 1;
    if (daysCount > MAX_RANGE_DAYS) {
        return { error: `Rentang tanggal maksimal ${MAX_RANGE_DAYS} hari.` };
    }

    return {
        active: true,
        mode: daysCount === 1 ? "day" : "range",
        startStr,
        endStr,
        daysCount,
        startDateObj: startDay.toDate(),
        endDateObj: endDay.endOf("day").toDate(),
        startDay,
        endDay,
    };
};

export const estimateMinutes = (exerciseCount) => Math.max(1, (Number(exerciseCount) || 0) * 2 + 2);

// Menit per baris latihan. duration_seconds 0 berarti durasi tidak tercatat, jadi diperkirakan
export const minutesForRows = async (rows) => {
    const needCount = [...new Set(rows.filter((r) => !(r.duration_seconds > 0)).map((r) => r.training_id))];

    let countMap = {};
    if (needCount.length) {
        const counts = await Exercises.findAll({
            where: { training_id: { [Op.in]: needCount } },
            attributes: ["training_id", [fn("COUNT", col("id")), "total"]],
            group: ["training_id"],
            raw: true,
        });
        countMap = Object.fromEntries(counts.map((c) => [c.training_id, Number(c.total)]));
    }

    return rows.map((r) => {
        if (r.duration_seconds > 0) {
            return {
                seconds: r.duration_seconds,
                minutes: Math.max(1, Math.round(r.duration_seconds / 60)),
                estimated: false,
            };
        }
        const est = estimateMinutes(countMap[r.training_id] ?? 0);
        return { seconds: est * 60, minutes: est, estimated: true };
    });
};

const dayKey = (d) => dayjs(d).tz(TZ).format("YYYY-MM-DD");

const weekStartOf = (d) => {
    const t = dayjs(d).tz(TZ);
    return t.subtract((t.day() + 6) % 7, "day").startOf("day");
};

export const getUserStats = async (userId, weekCount = 8, adminId = null, dateRange = null, programId = null) => {
    const rows = await UserCompletedTraining.findAll({
        where: {
            user_id: userId,
            ...(adminId ? { admin_id: adminId } : {}),
            ...(programId ? { program_id: programId } : {}),
        },
        attributes: ["training_id", "duration_seconds", "createdAt"],
        raw: true,
    });
    const minutes = await minutesForRows(rows);

    const days = new Set(rows.map((r) => dayKey(r.createdAt)));
    const today = dayjs().tz(TZ).startOf("day");

    let cursor = today;
    if (!days.has(cursor.format("YYYY-MM-DD"))) cursor = cursor.subtract(1, "day");
    let streak = 0;
    while (days.has(cursor.format("YYYY-MM-DD"))) {
        streak++;
        cursor = cursor.subtract(1, "day");
    }

    let longestStreak = 0;
    let run = 0;
    let prev = null;
    for (const day of [...days].sort()) {
        run = prev && dayjs.utc(day).diff(dayjs.utc(prev), "day") === 1 ? run + 1 : 1;
        longestStreak = Math.max(longestStreak, run);
        prev = day;
    }

    const byWeek = new Map();
    rows.forEach((r, i) => {
        const key = weekStartOf(r.createdAt).format("YYYY-MM-DD");
        const w = byWeek.get(key) ?? { seconds: 0, sessions: 0 };
        w.seconds += minutes[i].seconds;
        w.sessions += 1;
        byWeek.set(key, w);
    });

    const monday = weekStartOf(today);
    const weekly = Array.from({ length: weekCount }, (_, n) => {
        const key = monday.subtract(weekCount - 1 - n, "week").format("YYYY-MM-DD");
        const w = byWeek.get(key);
        return {
            weekStart: key,
            minutes: Math.round((w?.seconds ?? 0) / 60),
            sessions: w?.sessions ?? 0,
        };
    });

    const weekDays = Array.from({ length: 7 }, (_, i) => {
        const d = monday.add(i, "day");
        return {
            date: d.format("YYYY-MM-DD"),
            trained: days.has(d.format("YYYY-MM-DD")),
            isToday: d.isSame(today, "day"),
            isFuture: d.isAfter(today, "day"),
        };
    });

    const lastActiveAt = rows.reduce((max, r) => (!max || r.createdAt > max ? r.createdAt : max), null);
    const thisWeekMinutes = weekly[weekly.length - 1].minutes;
    const trainedDates = [...days].sort();

    if (dateRange?.active) {
        const activeIndices = [];
        rows.forEach((r, i) => {
            const key = dayKey(r.createdAt);
            if (key >= dateRange.startStr && key <= dateRange.endStr) {
                activeIndices.push(i);
            }
        });

        const totalSessions = activeIndices.length;
        const totalMinutes = Math.round(
            activeIndices.reduce((sum, idx) => sum + minutes[idx].seconds, 0) / 60
        );

        let hourly;
        let daily;
        let activeDays = 0;

        if (dateRange.mode === "day") {
            const byHour = Array.from({ length: 24 }, (_, hour) => ({
                hour,
                label: `${String(hour).padStart(2, "0")}:00`,
                seconds: 0,
                sessions: 0,
            }));
            activeIndices.forEach((idx) => {
                const hour = dayjs(rows[idx].createdAt).tz(TZ).hour();
                byHour[hour].seconds += minutes[idx].seconds;
                byHour[hour].sessions += 1;
            });
            hourly = byHour.map(({ hour, label, seconds, sessions }) => ({
                hour,
                label,
                minutes: Math.round(seconds / 60),
                sessions,
            }));
            activeDays = totalSessions > 0 ? 1 : 0;
        } else {
            const byDay = new Map();
            activeIndices.forEach((idx) => {
                const key = dayKey(rows[idx].createdAt);
                const d = byDay.get(key) ?? { seconds: 0, sessions: 0 };
                d.seconds += minutes[idx].seconds;
                d.sessions += 1;
                byDay.set(key, d);
            });
            daily = Array.from({ length: dateRange.daysCount }, (_, n) => {
                const key = dateRange.startDay.add(n, "day").format("YYYY-MM-DD");
                const d = byDay.get(key);
                return {
                    date: key,
                    minutes: Math.round((d?.seconds ?? 0) / 60),
                    sessions: d?.sessions ?? 0,
                };
            });
            activeDays = byDay.size;
        }

        return {
            streak,
            longestStreak,
            totalSessions,
            totalMinutes,
            thisWeekMinutes,
            lastActiveAt,
            weekly,
            weekDays,
            trainedDates,
            range: {
                mode: dateRange.mode,
                startDate: dateRange.startStr,
                endDate: dateRange.endStr,
                daysCount: dateRange.daysCount,
                activeDays,
            },
            ...(hourly ? { hourly } : {}),
            ...(daily ? { daily } : {}),
        };
    }

    return {
        streak,
        longestStreak,
        totalSessions: rows.length,
        totalMinutes: Math.round(minutes.reduce((sum, m) => sum + m.seconds, 0) / 60),
        thisWeekMinutes,
        lastActiveAt,
        weekly,
        weekDays,
        trainedDates,
        range: null,
    };
};
