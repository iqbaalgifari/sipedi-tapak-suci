import { DataTypes } from "sequelize";
import db from "../config/db.js";

const ProgramSchedule = db.define("program_schedules", {
    id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true,
    },
    program_id: {
        type: DataTypes.UUID,
        allowNull: false,
    },
    schedule_date: {
        type: DataTypes.DATEONLY,
        allowNull: false,
    },
    slot: {
        type: DataTypes.ENUM("Pagi", "Siang", "Sore"),
        allowNull: false,
    },
    start_time: {
        type: DataTypes.TIME,
        allowNull: false,
    },
    end_time: {
        type: DataTypes.TIME,
        allowNull: false,
    },
    training_id: {
        type: DataTypes.UUID,
        allowNull: false,
    },
    notes: {
        type: DataTypes.STRING,
        allowNull: true,
    },
    session_focus: {
        type: DataTypes.STRING,
        allowNull: true,
        defaultValue: null,
    },
    coach_evaluation: {
        type: DataTypes.TEXT,
        allowNull: true,
        defaultValue: null,
    },
}, {
    freezeTableName: true,
});

export default ProgramSchedule;
