import { DataTypes } from "sequelize";
import db from "../config/db.js";

const UserCompletedTraining = db.define("user_completed_training", {
    id: {
        type: DataTypes.INTEGER,
        autoIncrement: true,
        primaryKey: true,
    },
    user_id: {
        type: DataTypes.UUID,
        allowNull: false,
    },
    admin_id: {
        type: DataTypes.UUID,
        allowNull: true,
        defaultValue: null,
    },
    training_id: {
        type: DataTypes.UUID,
        allowNull: false,
    },
    training_name: {
        type: DataTypes.STRING,
        allowNull: false,
    },
    training_image: {
        type: DataTypes.STRING,
        allowNull: true,
    },
    program_id: {
        type: DataTypes.UUID,
        allowNull: true,
        defaultValue: null,
    },
    program_schedule_id: {
        type: DataTypes.UUID,
        allowNull: true,
        defaultValue: null,
    },
    duration_seconds: {
        type: DataTypes.INTEGER.UNSIGNED,
        allowNull: false,
        defaultValue: 0,
    },
    proof_image_url: {
        type: DataTypes.STRING(512),
        allowNull: true,
        defaultValue: null,
    },
    proof_image_id: {
        type: DataTypes.STRING(255),
        allowNull: true,
        defaultValue: null,
    },
    proof_video_url: {
        type: DataTypes.STRING(512),
        allowNull: true,
        defaultValue: null,
    },
    proof_video_id: {
        type: DataTypes.STRING(255),
        allowNull: true,
        defaultValue: null,
    },
    review_status: {
        type: DataTypes.ENUM("Pending", "Approved", "NeedsRevision"),
        allowNull: false,
        defaultValue: "Pending",
    },
    coach_feedback: {
        type: DataTypes.TEXT,
        allowNull: true,
        defaultValue: null,
    },
    athlete_notes: {
        type: DataTypes.TEXT,
        allowNull: true,
        defaultValue: null,
    },
    reviewed_by: {
        type: DataTypes.UUID,
        allowNull: true,
        defaultValue: null,
    },
    reviewed_at: {
        type: DataTypes.DATE,
        allowNull: true,
        defaultValue: null,
    },
}, {
    freezeTableName: true,
});

export default UserCompletedTraining;
