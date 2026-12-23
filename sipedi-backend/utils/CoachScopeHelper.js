import Class from "../models/ClassModel.js";
import ClassMember from "../models/ClassMemberModel.js";
import ProgramEnrollment from "../models/ProgramEnrollmentModel.js";
import TrainingProgram from "../models/TrainingProgramModel.js";
import User from "../models/UsersModel.js";

/**
 * Mengambil seluruh ID pelatih (admin_id) yang menaungi atlet
 * berdasarkan penugasan kelas, jurnal kepelatihan aktif, atau registered_by.
 */
export const getAthleteCoachIds = async (userId) => {
    if (!userId) return [];

    const [user, memberships, enrollments] = await Promise.all([
        User.findByPk(userId, { attributes: ["registered_by"], raw: true }),
        ClassMember.findAll({
            where: { user_id: userId },
            include: [{ model: Class, as: "class", attributes: ["admin_id"] }],
        }),
        ProgramEnrollment.findAll({
            where: { user_id: userId, status: "Active" },
            include: [{ model: TrainingProgram, as: "program", attributes: ["admin_id"] }],
        }),
    ]);

    const ids = new Set();
    if (user?.registered_by) ids.add(user.registered_by);
    for (const m of memberships) {
        if (m.class?.admin_id) ids.add(m.class.admin_id);
    }
    for (const e of enrollments) {
        if (e.program?.admin_id) ids.add(e.program.admin_id);
    }

    return [...ids];
};
