import { DataTypes } from "sequelize";
import db from "../config/db.js";
import User from "./UsersModel.js";
import UserTrainingList from "./UserTrainingList.js";

const Training = db.define("trainings", {
    id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true,
    },
    training_name: {
        type: DataTypes.STRING,
        allowNull: false,
    },
    training_description: {
        type: DataTypes.STRING,
        allowNull: false,
    },
    training_image: {
        type: DataTypes.STRING,
        allowNull: true,
    },
    training_image_id: {
        type: DataTypes.STRING,
        allowNull: true,
    },
    admin_id: {
        type: DataTypes.UUID,
        allowNull: true,
        defaultValue: null,
    },
    estimated_minutes: {
        type: DataTypes.INTEGER,
        allowNull: true,
    },
}, {
    freezeTableName: true,
});

export default Training;

User.belongsToMany(Training, { through: UserTrainingList, foreignKey: "user_id" });
Training.belongsToMany(User, { through: UserTrainingList, foreignKey: "training_id" });
