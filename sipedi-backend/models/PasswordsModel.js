import { DataTypes } from "sequelize";
import db from "../config/db.js";
import User from "./UsersModel.js";

const Password = db.define("passwords", {
    id: {
        type: DataTypes.INTEGER,
        autoIncrement: true,
        allowNull: false,
        primaryKey: true
    },
    password: {
        type: DataTypes.STRING,
        allowNull: false
    },
    uid: {
        type: DataTypes.UUID,
        allowNull: false
    }
}, {
    freezeTableName: true
})

export default Password

User.hasOne(Password, {foreignKey: "uid"})
Password.belongsTo(User, {foreignKey: "uid"})