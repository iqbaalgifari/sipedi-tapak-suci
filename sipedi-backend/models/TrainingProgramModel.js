import { DataTypes } from "sequelize";
import db from "../config/db.js";

const TrainingProgram = db.define("training_programs", {
    id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true,
    },
    program_name: {
        type: DataTypes.STRING,
        allowNull: false,
    },
    program_description: {
        type: DataTypes.STRING,
        allowNull: true,
    },
    period_type: {
        type: DataTypes.ENUM("Daily", "Weekly", "Monthly"),
        allowNull: false,
    },
    start_date: {
        type: DataTypes.DATEONLY,
        allowNull: false,
    },
    end_date: {
        type: DataTypes.DATEONLY,
        allowNull: false,
    },
    class_id: {
        type: DataTypes.UUID,
        allowNull: true,
    },
    age_group_id: {
        type: DataTypes.UUID,
        allowNull: true,
    },
    weight_class_id: {
        type: DataTypes.UUID,
        allowNull: true,
    },
    seni_category_id: {
        type: DataTypes.UUID,
        allowNull: true,
    },
    is_public: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: false,
    },
    status: {
        type: DataTypes.ENUM("Draft", "Published", "Archived"),
        allowNull: false,
        defaultValue: "Draft",
    },
    admin_id: {
        type: DataTypes.UUID,
        allowNull: false,
    },
}, {
    freezeTableName: true,
});

export default TrainingProgram;
