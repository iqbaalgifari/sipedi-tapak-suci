import { DataTypes } from "sequelize";
import db from "../config/db.js";
import Training from "./TrainingModel.js";
import User from "./UsersModel.js";
import UserExerciseProgress from "./UserExercisesList.js";

const Exercises = db.define("exercises", {
    id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true,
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
    exercise_image_id: {
        type: DataTypes.STRING,
        allowNull: true,
    },
    exercise_video: {
        type: DataTypes.STRING,
        allowNull: true,
    },
    exercise_video_id: {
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
    admin_id: {
        type: DataTypes.UUID,
        allowNull: true,
        defaultValue: null,
    },
    training_id: {
        type: DataTypes.UUID,
        allowNull: false,
    },
}, {
    freezeTableName: true,
});

export default Exercises;

Training.hasMany(Exercises, { foreignKey: "training_id", as: "exercises", onDelete: "CASCADE" });
Exercises.belongsTo(Training, { foreignKey: "training_id", as: "training" });

User.belongsToMany(Exercises, { through: UserExerciseProgress, foreignKey: "user_id" });
Exercises.belongsToMany(User, { through: UserExerciseProgress, foreignKey: "exercise_id" });
