import { DataTypes } from "sequelize";
import db from "../config/db.js";

const Otp = db.define("otp", {
    id: {
        type: DataTypes.INTEGER,
        autoIncrement: true,
        primaryKey: true
    },
    email: {
        type: DataTypes.STRING,
        allowNull: false
    },
    otp_code: {
        type: DataTypes.STRING,
        allowNull: false
    },
    platform: {
        type: DataTypes.ENUM("app", "admin"),
        allowNull: false,
        defaultValue: "app"
    },
    expiresAt: {
        type: DataTypes.DATE,
        allowNull: false
    }
})

export default Otp