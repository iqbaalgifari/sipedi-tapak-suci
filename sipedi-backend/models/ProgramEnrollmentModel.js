import { DataTypes } from "sequelize";
import db from "../config/db.js";

const ProgramEnrollment = db.define("program_enrollments", {
    id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true,
    },
    program_id: {
        type: DataTypes.UUID,
        allowNull: false,
    },
    user_id: {
        type: DataTypes.UUID,
        allowNull: false,
    },
    assigned_by: {
        type: DataTypes.UUID,
        allowNull: false,
    },
    status: {
        type: DataTypes.ENUM("Active", "Completed", "Cancelled"),
        allowNull: false,
        defaultValue: "Active",
    },
}, {
    freezeTableName: true,
});

export default ProgramEnrollment;
