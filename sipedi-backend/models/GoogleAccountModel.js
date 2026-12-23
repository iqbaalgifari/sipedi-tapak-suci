import { DataTypes } from "sequelize";
import db from "../config/db.js";
import User from "./UsersModel.js";

const GoogleAccount = db.define("google_accounts", {
    id: {
        type: DataTypes.INTEGER,
        autoIncrement: true,
        allowNull: false,
        primaryKey: true
    },
    // "sub" dari ID token Google: ID unik & permanen milik akun Google
    google_id: {
        type: DataTypes.STRING,
        allowNull: false,
        unique: true
    },
    uid: {
        type: DataTypes.UUID,
        allowNull: false
    }
}, {
    freezeTableName: true
})

export default GoogleAccount

User.hasOne(GoogleAccount, {foreignKey: "uid"})
GoogleAccount.belongsTo(User, {foreignKey: "uid"})