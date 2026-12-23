import { DataTypes } from "sequelize";
import db from "../config/db.js";

const ClassMember = db.define("class_members", {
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
    weight_class_id: {
        type: DataTypes.UUID,
        allowNull: true,
        defaultValue: null,
    },
    seni_category_id: {
        type: DataTypes.UUID,
        allowNull: true,
        defaultValue: null,
    },
    user_id: {
        type: DataTypes.UUID,
        allowNull: false,
    },
    assigned_by: {
        type: DataTypes.UUID,
        allowNull: false,
    },
}, {
    freezeTableName: true,
});

export default ClassMember;
