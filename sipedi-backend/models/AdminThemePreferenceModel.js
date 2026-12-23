import { DataTypes } from "sequelize";
import db from "../config/db.js";

const AdminThemePreference = db.define(
    "admin_theme_preferences",
    {
        id: {
            type: DataTypes.UUID,
            defaultValue: DataTypes.UUIDV4,
            primaryKey: true,
        },
        user_id: {
            type: DataTypes.UUID,
            allowNull: false,
            unique: true,
        },
        theme: {
            type: DataTypes.JSON,
            allowNull: false,
        },
    },
    {
        tableName: "admin_theme_preferences",
        freezeTableName: true,
    }
);

export default AdminThemePreference;
