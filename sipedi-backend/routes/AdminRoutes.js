import express from "express";
import { VerifyAdmin } from "../middleware/Authorization.js";
import {
    AddExercises,
    AddTraining,
    CreateUser,
    DeleteExerciseById,
    DeleteTrainingById,
    DeleteUserByAdmin,
    DetachUserFromCoach,
    EditExercise,
    EdiTraining,
    GetAdminNotifications,
    GetAdminTheme,
    GetAdminUnreadCount,
    GetDashboard,
    GetExercises,
    GetJournalSubmissions,
    GetTrainingById,
    GetTrainings,
    GetUserById,
    GetUserCompletedTrainings,
    GetUsers,
    MarkAdminNotificationAsRead,
    MarkAllAdminNotificationsAsRead,
    ResetAdminTheme,
    ReviewCompletedTraining,
    UpdateAdminTheme,
    UpdateUserByAdmin,
    UpdateUserStatus,
    AdminGlobalSearch,
} from "../controllers/AdminControllers.js";
import {
    AssignAgeGroupMembers,
    CreateAgeGroup,
    CreateClass,
    CreateProgram,
    CreateSeniCategory,
    CreateWeightClass,
    DeleteAgeGroup,
    DeleteClass,
    DeleteProgram,
    DeleteSeniCategory,
    DeleteWeightClass,
    DuplicateProgram,
    EnrollProgramUsers,
    ExportProgramCsv,
    GetAgeGroupById,
    GetAgeGroupMembers,
    GetAgeGroupsByClass,
    GetAllAgeGroups,
    GetClassById,
    GetClasses,
    GetClassMembers,
    GetProgramById,
    GetPrograms,
    GetSeniCategories,
    GetWeightClasses,
    RemoveClassMember,
    RemoveProgramEnrollment,
    SaveProgramSchedules,
    SaveSessionAttendances,
    UpdateAgeGroup,
    UpdateClass,
    UpdateProgram,
    UpdateProgramStatus,
    UpdateWeightClass,
} from "../controllers/CoachingControllers.js";
import {
    ADMIN_READ,
    ADMIN_HEAVY,
    ADMIN_WRITE,
    ADMIN_UPLOAD,
    ADMIN_DELETE,
} from "../middleware/rate-limit/index.js";

const router = express.Router();

// Kelas, Golongan Umur & Kelas Berat Badan (Tanding / Seni)
router.get("/api/admin/classes", VerifyAdmin, ADMIN_READ, GetClasses);
router.post("/api/admin/classes", VerifyAdmin, ADMIN_UPLOAD, CreateClass);
router.get("/api/admin/classes/:classId", VerifyAdmin, ADMIN_READ, GetClassById);
router.put("/api/admin/classes/:classId", VerifyAdmin, ADMIN_UPLOAD, UpdateClass);
router.delete("/api/admin/classes/:classId", VerifyAdmin, ADMIN_DELETE, DeleteClass);

router.get("/api/admin/age-groups", VerifyAdmin, ADMIN_READ, GetAllAgeGroups);
router.post("/api/admin/age-groups", VerifyAdmin, ADMIN_UPLOAD, CreateAgeGroup);
router.get("/api/admin/age-groups/:ageGroupId", VerifyAdmin, ADMIN_READ, GetAgeGroupById);
router.put("/api/admin/age-groups/:ageGroupId", VerifyAdmin, ADMIN_UPLOAD, UpdateAgeGroup);
router.delete("/api/admin/age-groups/:ageGroupId", VerifyAdmin, ADMIN_DELETE, DeleteAgeGroup);

router.get("/api/admin/classes/:classId/age-groups", VerifyAdmin, ADMIN_READ, GetAgeGroupsByClass);
router.post("/api/admin/classes/:classId/age-groups", VerifyAdmin, ADMIN_UPLOAD, CreateAgeGroup);
router.get("/api/admin/classes/:classId/age-groups/:ageGroupId", VerifyAdmin, ADMIN_READ, GetAgeGroupById);
router.put("/api/admin/classes/:classId/age-groups/:ageGroupId", VerifyAdmin, ADMIN_UPLOAD, UpdateAgeGroup);
router.delete("/api/admin/classes/:classId/age-groups/:ageGroupId", VerifyAdmin, ADMIN_DELETE, DeleteAgeGroup);

// Kelas Berat Badan di dalam Golongan Umur
router.get("/api/admin/weight-classes", VerifyAdmin, ADMIN_READ, GetWeightClasses);
router.post("/api/admin/weight-classes", VerifyAdmin, ADMIN_WRITE, CreateWeightClass);
router.put("/api/admin/weight-classes/:weightClassId", VerifyAdmin, ADMIN_WRITE, UpdateWeightClass);
router.delete("/api/admin/weight-classes/:weightClassId", VerifyAdmin, ADMIN_DELETE, DeleteWeightClass);

router.get("/api/admin/age-groups/:ageGroupId/weight-classes", VerifyAdmin, ADMIN_READ, GetWeightClasses);
router.post("/api/admin/age-groups/:ageGroupId/weight-classes", VerifyAdmin, ADMIN_WRITE, CreateWeightClass);

// Kategori TGR di dalam Golongan Umur (khusus kelas Seni)
router.get("/api/admin/seni-categories", VerifyAdmin, ADMIN_READ, GetSeniCategories);
router.post("/api/admin/seni-categories", VerifyAdmin, ADMIN_WRITE, CreateSeniCategory);
router.delete("/api/admin/seni-categories/:seniCategoryId", VerifyAdmin, ADMIN_DELETE, DeleteSeniCategory);

router.get("/api/admin/age-groups/:ageGroupId/seni-categories", VerifyAdmin, ADMIN_READ, GetSeniCategories);
router.post("/api/admin/age-groups/:ageGroupId/seni-categories", VerifyAdmin, ADMIN_WRITE, CreateSeniCategory);

// Anggota Kelas, Golongan Umur & Kelas Berat Badan
router.get("/api/admin/classes/:classId/members", VerifyAdmin, ADMIN_READ, GetClassMembers);
router.get("/api/admin/classes/:classId/age-groups/:ageGroupId/members", VerifyAdmin, ADMIN_READ, GetAgeGroupMembers);
router.post("/api/admin/classes/:classId/age-groups/:ageGroupId/members", VerifyAdmin, ADMIN_WRITE, AssignAgeGroupMembers);
router.delete("/api/admin/classes/:classId/members/:userId", VerifyAdmin, ADMIN_DELETE, RemoveClassMember);

// Program Pelatihan, Jadwal & Pendaftaran
router.get("/api/admin/programs", VerifyAdmin, ADMIN_READ, GetPrograms);
router.post("/api/admin/programs", VerifyAdmin, ADMIN_WRITE, CreateProgram);
router.get("/api/admin/programs/:programId", VerifyAdmin, ADMIN_READ, GetProgramById);
router.get("/api/admin/programs/:programId/export", VerifyAdmin, ADMIN_HEAVY, ExportProgramCsv);
router.post("/api/admin/programs/:programId/duplicate", VerifyAdmin, ADMIN_WRITE, DuplicateProgram);
router.put("/api/admin/programs/:programId", VerifyAdmin, ADMIN_WRITE, UpdateProgram);
router.delete("/api/admin/programs/:programId", VerifyAdmin, ADMIN_DELETE, DeleteProgram);
router.put("/api/admin/programs/:programId/schedules", VerifyAdmin, ADMIN_WRITE, SaveProgramSchedules);
router.put("/api/admin/programs/:programId/schedules/:scheduleId/attendances", VerifyAdmin, ADMIN_WRITE, SaveSessionAttendances);
router.patch("/api/admin/programs/:programId/publish", VerifyAdmin, ADMIN_WRITE, UpdateProgramStatus);
router.patch("/api/admin/programs/:programId/status", VerifyAdmin, ADMIN_WRITE, UpdateProgramStatus);
router.post("/api/admin/programs/:programId/enrollments", VerifyAdmin, ADMIN_WRITE, EnrollProgramUsers);
router.delete("/api/admin/programs/:programId/enrollments/:userId", VerifyAdmin, ADMIN_DELETE, RemoveProgramEnrollment);

// Latihan & Gerakan
router.get("/api/admin/trainings", VerifyAdmin, ADMIN_READ, GetTrainings);
router.post("/api/admin/trainings", VerifyAdmin, ADMIN_UPLOAD, AddTraining);
router.get("/api/admin/trainings/:trainingId", VerifyAdmin, ADMIN_READ, GetTrainingById);
router.put("/api/admin/trainings/:trainingId", VerifyAdmin, ADMIN_UPLOAD, EdiTraining);
router.delete("/api/admin/trainings/:trainingId", VerifyAdmin, ADMIN_DELETE, DeleteTrainingById);

router.get("/api/admin/exercises", VerifyAdmin, ADMIN_READ, GetExercises);
router.post("/api/admin/exercises", VerifyAdmin, ADMIN_UPLOAD, AddExercises);
router.post("/api/admin/trainings/:trainingId/exercises", VerifyAdmin, ADMIN_UPLOAD, AddExercises);
router.put("/api/admin/exercises/:exerciseId", VerifyAdmin, ADMIN_UPLOAD, EditExercise);
router.delete("/api/admin/exercises/:exerciseId", VerifyAdmin, ADMIN_DELETE, DeleteExerciseById);

// Dashboard & Pengguna
router.get("/api/dashboard", VerifyAdmin, ADMIN_HEAVY, GetDashboard);
router.get("/api/users", VerifyAdmin, ADMIN_READ, GetUsers);
router.post("/api/users", VerifyAdmin, ADMIN_WRITE, CreateUser);
router.get("/api/users/:userId", VerifyAdmin, ADMIN_READ, GetUserById);
router.put("/api/users/:userId", VerifyAdmin, ADMIN_WRITE, UpdateUserByAdmin);
router.patch("/api/users/:userId/status", VerifyAdmin, ADMIN_WRITE, UpdateUserStatus);
router.delete("/api/users/:userId", VerifyAdmin, ADMIN_DELETE, DeleteUserByAdmin);
router.delete("/api/admin/users/:userId/coach-links", VerifyAdmin, ADMIN_DELETE, DetachUserFromCoach);
router.get("/api/users/:userId/completed", VerifyAdmin, ADMIN_READ, GetUserCompletedTrainings);

// Pemeriksaan & Umpan Balik Jurnal Latihan
router.get("/api/admin/journal-reviews", VerifyAdmin, ADMIN_READ, GetJournalSubmissions);
router.patch("/api/admin/completed/:completedId/review", VerifyAdmin, ADMIN_WRITE, ReviewCompletedTraining);

// Notifikasi Admin
router.get("/api/admin/notifications", VerifyAdmin, ADMIN_READ, GetAdminNotifications);
router.get("/api/admin/notifications/unread-count", VerifyAdmin, ADMIN_READ, GetAdminUnreadCount);
router.put("/api/admin/notifications/:notificationId/read", VerifyAdmin, ADMIN_WRITE, MarkAdminNotificationAsRead);
router.put("/api/admin/notifications/read-all", VerifyAdmin, ADMIN_WRITE, MarkAllAdminNotificationsAsRead);

// Pencarian Global Admin
router.get("/api/admin/search", VerifyAdmin, ADMIN_HEAVY, AdminGlobalSearch);

// Preferensi Tema Warna Admin (per pelatih)
router.get("/api/admin/theme", VerifyAdmin, ADMIN_READ, GetAdminTheme);
router.put("/api/admin/theme", VerifyAdmin, ADMIN_WRITE, UpdateAdminTheme);
router.delete("/api/admin/theme", VerifyAdmin, ADMIN_WRITE, ResetAdminTheme);

export default router;
