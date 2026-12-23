import { DataTypes } from "sequelize";
import db from "../config/db.js";

const Class = db.define("classes", {
    id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true,
    },
    class_name: {
        type: DataTypes.STRING,
        allowNull: false,
    },
    class_type: {
        type: DataTypes.ENUM("Tanding", "Seni"),
        allowNull: false,
    },
    class_image: {
        type: DataTypes.STRING,
        allowNull: true,
    },
    class_image_id: {
        type: DataTypes.STRING,
        allowNull: true,
    },
    admin_id: {
        type: DataTypes.UUID,
        allowNull: false,
    },
}, {
    freezeTableName: true,
});

export default Class;
