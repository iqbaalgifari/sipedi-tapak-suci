import { DataTypes } from "sequelize";
import db from "../config/db.js";

const UserExerciseProgress = db.define("user_exercise_progress", {
    id: {
        type: DataTypes.INTEGER,
        autoIncrement: true,
        primaryKey: true,
    },
    user_id: {
        type: DataTypes.UUID,
        allowNull: false,
    },
    exercise_id: {
        type: DataTypes.UUID,
        allowNull: false,
    },
    exercise_name: {
        type: DataTypes.STRING,
        allowNull: false,
    },
    exercise_description: {
        type: DataTypes.STRING,
        allowNull: false,
    },
    exercise_image: {
        type: DataTypes.STRING,
        allowNull: true,
    },
    exercise_video: {
        type: DataTypes.STRING,
        allowNull: true,
    },
    repetition: {
        type: DataTypes.INTEGER,
        allowNull: true,
    },
    countdown_seconds: {
        type: DataTypes.INTEGER,
        allowNull: true,
    },
    distance: {
        type: DataTypes.FLOAT,
        allowNull: true,
    },
    status: {
        type: DataTypes.ENUM("Not completed", "In progress", "Completed"),
        defaultValue: "Not completed",
    },
}, {
    freezeTableName: true,
});

export default UserExerciseProgress;
