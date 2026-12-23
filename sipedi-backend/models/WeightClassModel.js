import { DataTypes } from "sequelize";
import db from "../config/db.js";

const WeightClass = db.define("weight_classes", {
    id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true,
    },
    class_id: {
        type: DataTypes.UUID,
        allowNull: false,
    },
    age_group_id: {
        type: DataTypes.UUID,
        allowNull: false,
    },
    weight_class_name: {
        type: DataTypes.STRING(100),
        allowNull: false,
    },
    min_weight_kg: {
        type: DataTypes.DECIMAL(5, 2),
        allowNull: false,
    },
    max_weight_kg: {
        type: DataTypes.DECIMAL(5, 2),
        allowNull: false,
    },
}, {
    freezeTableName: true,
});

export default WeightClass;
