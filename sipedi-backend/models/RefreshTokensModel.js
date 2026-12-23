import { DataTypes } from "sequelize";
import db from "../config/db.js";
import User from "./UsersModel.js";

const Token = db.define("tokens", {
    id: {
        type: DataTypes.INTEGER,
        autoIncrement: true,
        allowNull: false,
        primaryKey: true
    },
    refreshToken: {
        type: DataTypes.STRING(400),
        allowNull: true,
    },
    uid: {
        type: DataTypes.UUID,
        allowNull: false
    }
}, {
    freezeTableName: true
})

export default Token

User.hasOne(Token, {foreignKey: "uid"})
Token.belongsTo(User, {foreignKey: "uid"})