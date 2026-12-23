import User from "./UsersModel.js";
import Class from "./ClassModel.js";
import AgeGroup from "./AgeGroupModel.js";
import WeightClass from "./WeightClassModel.js";
import SeniCategory from "./SeniCategoryModel.js";
import ClassMember from "./ClassMemberModel.js";
import Training from "./TrainingModel.js";
import Exercises from "./Excercises.js";
import TrainingProgram from "./TrainingProgramModel.js";
import ProgramSchedule from "./ProgramScheduleModel.js";
import ProgramEnrollment from "./ProgramEnrollmentModel.js";
import UserTrainingList from "./UserTrainingList.js";
import UserCompletedTraining from "./UserCompletedTraining.js";
import AdminThemePreference from "./AdminThemePreferenceModel.js";
import SessionAttendance from "./SessionAttendanceModel.js";

// Class & Age Groups (Golongan Umur) & Weight Classes (Kelas Berat Badan)
Class.hasMany(AgeGroup, { foreignKey: "class_id", as: "age_groups", onDelete: "CASCADE" });
AgeGroup.belongsTo(Class, { foreignKey: "class_id", as: "class" });

Class.hasMany(WeightClass, { foreignKey: "class_id", as: "weight_classes", onDelete: "CASCADE" });
WeightClass.belongsTo(Class, { foreignKey: "class_id", as: "class" });

AgeGroup.hasMany(WeightClass, { foreignKey: "age_group_id", as: "weight_classes", onDelete: "CASCADE" });
WeightClass.belongsTo(AgeGroup, { foreignKey: "age_group_id", as: "age_group" });

Class.hasMany(SeniCategory, { foreignKey: "class_id", as: "seni_categories", onDelete: "CASCADE" });
SeniCategory.belongsTo(Class, { foreignKey: "class_id", as: "class" });

AgeGroup.hasMany(SeniCategory, { foreignKey: "age_group_id", as: "seni_categories", onDelete: "CASCADE" });
SeniCategory.belongsTo(AgeGroup, { foreignKey: "age_group_id", as: "age_group" });

Class.belongsTo(User, { foreignKey: "admin_id", as: "admin" });

// Class Members
Class.hasMany(ClassMember, { foreignKey: "class_id", as: "members", onDelete: "CASCADE" });
ClassMember.belongsTo(Class, { foreignKey: "class_id", as: "class" });

AgeGroup.hasMany(ClassMember, { foreignKey: "age_group_id", as: "members", onDelete: "CASCADE" });
ClassMember.belongsTo(AgeGroup, { foreignKey: "age_group_id", as: "age_group" });

WeightClass.hasMany(ClassMember, { foreignKey: "weight_class_id", as: "members", onDelete: "SET NULL" });
ClassMember.belongsTo(WeightClass, { foreignKey: "weight_class_id", as: "weight_class" });

SeniCategory.hasMany(ClassMember, { foreignKey: "seni_category_id", as: "members", onDelete: "SET NULL" });
ClassMember.belongsTo(SeniCategory, { foreignKey: "seni_category_id", as: "seni_category" });

User.hasMany(ClassMember, { foreignKey: "user_id", as: "classMemberships", onDelete: "CASCADE" });
ClassMember.belongsTo(User, { foreignKey: "user_id", as: "user" });
ClassMember.belongsTo(User, { foreignKey: "assigned_by", as: "assigner" });

// Training Programs
Class.hasMany(TrainingProgram, { foreignKey: "class_id", as: "programs", onDelete: "CASCADE" });
TrainingProgram.belongsTo(Class, { foreignKey: "class_id", as: "class" });

AgeGroup.hasMany(TrainingProgram, { foreignKey: "age_group_id", as: "programs", onDelete: "SET NULL" });
TrainingProgram.belongsTo(AgeGroup, { foreignKey: "age_group_id", as: "age_group" });

WeightClass.hasMany(TrainingProgram, { foreignKey: "weight_class_id", as: "programs", onDelete: "SET NULL" });
TrainingProgram.belongsTo(WeightClass, { foreignKey: "weight_class_id", as: "weight_class" });

SeniCategory.hasMany(TrainingProgram, { foreignKey: "seni_category_id", as: "programs", onDelete: "SET NULL" });
TrainingProgram.belongsTo(SeniCategory, { foreignKey: "seni_category_id", as: "seni_category" });

TrainingProgram.belongsTo(User, { foreignKey: "admin_id", as: "admin" });

// Program Schedules
TrainingProgram.hasMany(ProgramSchedule, { foreignKey: "program_id", as: "schedules", onDelete: "CASCADE" });
ProgramSchedule.belongsTo(TrainingProgram, { foreignKey: "program_id", as: "program" });

Training.hasMany(ProgramSchedule, { foreignKey: "training_id", as: "schedules" });
ProgramSchedule.belongsTo(Training, { foreignKey: "training_id", as: "training" });

// Program Enrollments
TrainingProgram.hasMany(ProgramEnrollment, { foreignKey: "program_id", as: "enrollments", onDelete: "CASCADE" });
ProgramEnrollment.belongsTo(TrainingProgram, { foreignKey: "program_id", as: "program" });

User.hasMany(ProgramEnrollment, { foreignKey: "user_id", as: "programEnrollments", onDelete: "CASCADE" });
ProgramEnrollment.belongsTo(User, { foreignKey: "user_id", as: "user" });
ProgramEnrollment.belongsTo(User, { foreignKey: "assigned_by", as: "assigner" });

// Tracking links
UserTrainingList.belongsTo(TrainingProgram, { foreignKey: "program_id", as: "program" });
UserTrainingList.belongsTo(ProgramSchedule, { foreignKey: "program_schedule_id", as: "schedule" });
UserCompletedTraining.belongsTo(TrainingProgram, { foreignKey: "program_id", as: "program" });
UserCompletedTraining.belongsTo(ProgramSchedule, { foreignKey: "program_schedule_id", as: "schedule" });

// Admin Theme Preferences (per pelatih)
User.hasOne(AdminThemePreference, { foreignKey: "user_id", as: "themePreference", onDelete: "CASCADE" });
AdminThemePreference.belongsTo(User, { foreignKey: "user_id", as: "user" });

// Session Attendances (Absensi Tatap Muka per Sesi Jurnal)
TrainingProgram.hasMany(SessionAttendance, { foreignKey: "program_id", as: "attendances", onDelete: "CASCADE" });
SessionAttendance.belongsTo(TrainingProgram, { foreignKey: "program_id", as: "program" });
ProgramSchedule.hasMany(SessionAttendance, { foreignKey: "program_schedule_id", as: "attendances", onDelete: "CASCADE" });
SessionAttendance.belongsTo(ProgramSchedule, { foreignKey: "program_schedule_id", as: "schedule" });
User.hasMany(SessionAttendance, { foreignKey: "user_id", as: "sessionAttendances", onDelete: "CASCADE" });
SessionAttendance.belongsTo(User, { foreignKey: "user_id", as: "user" });

export {
    User,
    Class,
    AgeGroup,
    WeightClass,
    SeniCategory,
    ClassMember,
    Training,
    Exercises,
    TrainingProgram,
    ProgramSchedule,
    ProgramEnrollment,
    AdminThemePreference,
    SessionAttendance,
};
