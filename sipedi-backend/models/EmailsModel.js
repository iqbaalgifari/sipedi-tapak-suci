import { DataTypes } from "sequelize";
import db from "../config/db.js";
import User from "./UsersModel.js";

const Email = db.define("emails", {
    id: {
        type: DataTypes.INTEGER,
        autoIncrement: true,
        allowNull: false,
        primaryKey: true,
    },
    email: {
        type: DataTypes.STRING,
        allowNull: false,
        unique: true,
        validate: {
            isEmail: true,
        },
    },
    uid: {
        type: DataTypes.UUID,
        allowNull: false,
    },
}, {
    freezeTableName: true,
});

export default Email;

User.hasOne(Email, { foreignKey: "uid" });
Email.belongsTo(User, { foreignKey: "uid" });
