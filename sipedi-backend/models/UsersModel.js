import { DataTypes } from "sequelize";
import db from "../config/db.js";

const User = db.define("users", {
    id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true,
    },
    username: {
        type: DataTypes.STRING,
        allowNull: false,
    },
    role: {
        type: DataTypes.ENUM("User", "Admin"),
        allowNull: false,
    },
    activation_status: {
        type: DataTypes.ENUM("Active", "Inactive"),
        allowNull: false,
        defaultValue: "Active",
    },
    registered_by: {
        type: DataTypes.UUID,
        allowNull: true,
        defaultValue: null,
    },
    image: {
        type: DataTypes.STRING,
        allowNull: true,
    },
    user_image_id: {
        type: DataTypes.STRING,
        allowNull: true,
        defaultValue: null,
    },
}, {
    freezeTableName: true,
});

export default User;
