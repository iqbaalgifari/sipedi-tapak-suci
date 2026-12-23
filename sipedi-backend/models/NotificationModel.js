import { DataTypes } from "sequelize"
import db from "../config/db.js"
import User from "./UsersModel.js"

// Sumber kebenaran daftar notifikasi. Firebase hanya dipakai untuk mengirim push.
const Notification = db.define("notifications", {
    id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
    user_id: { type: DataTypes.UUID, allowNull: false },
    // first_workout | session_milestone | streak | unfinished_training | streak_at_risk
    type: { type: DataTypes.STRING(40), allowNull: false },
    // Parameter untuk menyusun teks, misalnya { count: 50 } atau { days: 7 }
    params: { type: DataTypes.JSON, allowNull: true, defaultValue: {} },
    // Mencegah notifikasi yang sama terkirim dua kali (unik per user)
    dedupe_key: { type: DataTypes.STRING(120), allowNull: false },
    is_read: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    read_at: { type: DataTypes.DATE, allowNull: true },
}, {
    tableName: "notifications",
    freezeTableName: true,
})

// Relasi di level aplikasi (untuk include/query). Foreign key di database sudah dibuat lewat SQL
// dengan ON DELETE CASCADE, jadi tidak ada tabel yang berubah dari baris ini.
User.hasMany(Notification, { foreignKey: "user_id", as: "notifications", onDelete: "CASCADE" })
Notification.belongsTo(User, { foreignKey: "user_id", as: "user" })

export default Notification