import { DataTypes } from "sequelize"
import db from "../config/db.js"
import User from "./UsersModel.js"

const NotificationPreference = db.define("notification_preferences", {
    id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
    user_id: { type: DataTypes.UUID, allowNull: false, unique: true },
    achievements: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
    reminders: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
}, {
    tableName: "notification_preferences",
    freezeTableName: true,
})

// Relasi di level aplikasi (untuk include/query). Foreign key di database sudah dibuat lewat SQL
// dengan ON DELETE CASCADE, jadi tidak ada tabel yang berubah dari baris ini.
User.hasOne(NotificationPreference, { foreignKey: "user_id", as: "notification_preference", onDelete: "CASCADE" })
NotificationPreference.belongsTo(User, { foreignKey: "user_id", as: "user" })

export default NotificationPreference