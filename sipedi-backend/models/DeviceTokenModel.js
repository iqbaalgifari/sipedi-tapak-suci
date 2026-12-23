import { DataTypes } from "sequelize"
import db from "../config/db.js"
import User from "./UsersModel.js"

// Satu baris = satu perangkat (token FCM). Satu user bisa punya banyak perangkat.
const DeviceToken = db.define("device_tokens", {
    id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
    user_id: { type: DataTypes.UUID, allowNull: false },
    token: { type: DataTypes.STRING(255), allowNull: false, unique: true },
    platform: { type: DataTypes.STRING(10), allowNull: false, defaultValue: "android" },
    language: { type: DataTypes.STRING(10), allowNull: false, defaultValue: "id-ID" },
}, {
    tableName: "device_tokens",
    freezeTableName: true,
})

// Relasi di level aplikasi (untuk include/query). Foreign key di database sudah dibuat lewat SQL
// dengan ON DELETE CASCADE, jadi tidak ada tabel yang berubah dari baris ini.
User.hasMany(DeviceToken, { foreignKey: "user_id", as: "device_tokens", onDelete: "CASCADE" })
DeviceToken.belongsTo(User, { foreignKey: "user_id", as: "user" })

export default DeviceToken