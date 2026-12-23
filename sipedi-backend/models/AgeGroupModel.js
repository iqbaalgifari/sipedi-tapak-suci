import { DataTypes } from "sequelize";
import db from "../config/db.js";

export const AGE_GROUPS = [
    "Pra Usia Dini",
    "Usia Dini",
    "Pra Remaja",
    "Remaja",
    "Dewasa",
    "Master",
];

const AgeGroup = db.define("age_groups", {
    id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true,
    },
    class_id: {
        type: DataTypes.UUID,
        allowNull: false,
    },
    age_group_name: {
        type: DataTypes.ENUM(...AGE_GROUPS),
        allowNull: false,
    },
    age_group_image: {
        type: DataTypes.STRING,
        allowNull: true,
    },
    age_group_image_id: {
        type: DataTypes.STRING,
        allowNull: true,
    },
}, {
    freezeTableName: true,
});

export default AgeGroup;
