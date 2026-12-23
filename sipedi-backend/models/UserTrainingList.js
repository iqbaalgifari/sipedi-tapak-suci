import { DataTypes } from "sequelize";
import db from "../config/db.js";

const UserTrainingList = db.define("user_training_list", {
    id: {
        type: DataTypes.INTEGER,
        autoIncrement: true,
        primaryKey: true,
    },
    user_id: {
        type: DataTypes.UUID,
        allowNull: false,
    },
    training_id: {
        type: DataTypes.UUID,
        allowNull: false,
    },
    training_name: {
        type: DataTypes.STRING,
        allowNull: false,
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
    elapsed_seconds: {
        type: DataTypes.INTEGER.UNSIGNED,
        allowNull: false,
        defaultValue: 0,
    },
    status: {
        type: DataTypes.ENUM("In progress", "Completed"),
        allowNull: false,
    },
}, {
    freezeTableName: true,
});

export default UserTrainingList;
