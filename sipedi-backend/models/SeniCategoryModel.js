import { DataTypes } from "sequelize";
import db from "../config/db.js";

export const SENI_CATEGORIES = ["Tunggal", "Ganda", "Regu"];

const SeniCategory = db.define("seni_categories", {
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
    category_name: {
        type: DataTypes.ENUM(...SENI_CATEGORIES),
        allowNull: false,
    },
}, {
    freezeTableName: true,
});

export default SeniCategory;
