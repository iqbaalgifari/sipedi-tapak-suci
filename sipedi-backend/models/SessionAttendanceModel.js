import { DataTypes } from "sequelize";
import db from "../config/db.js";

const SessionAttendance = db.define("session_attendances", {
    id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true,
    },
    program_id: {
        type: DataTypes.UUID,
        allowNull: false,
    },
    program_schedule_id: {
        type: DataTypes.UUID,
        allowNull: false,
    },
    user_id: {
        type: DataTypes.UUID,
        allowNull: false,
    },
    admin_id: {
        type: DataTypes.UUID,
        allowNull: false,
    },
    status: {
        type: DataTypes.ENUM("Hadir", "Izin", "Sakit", "Alfa"),
        allowNull: false,
        defaultValue: "Hadir",
    },
    notes: {
        type: DataTypes.STRING(255),
        allowNull: true,
        defaultValue: null,
    },
    marked_at: {
        type: DataTypes.DATE,
        allowNull: false,
        defaultValue: DataTypes.NOW,
    },
}, {
    freezeTableName: true,
    indexes: [
        { unique: true, name: "uq_attendance_schedule_user", fields: ["program_schedule_id", "user_id"] },
        { name: "idx_attendance_program", fields: ["program_id"] },
        { name: "idx_attendance_admin", fields: ["admin_id"] },
    ],
});

export default SessionAttendance;
