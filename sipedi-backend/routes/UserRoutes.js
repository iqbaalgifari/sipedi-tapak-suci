import express from "express";
import { VerifyUser } from "../middleware/Authorization.js";
import {
    AddTrainingTime,
    checkCompletionStatus,
    CompleteTraining,
    EnrollPublicProgram,
    FinishExercise,
    getAllUserCompletedTraining,
    getAllUserCompletedTrainingByDate,
    getAllUserInProgressExercise,
    getAllUserInProgressTraining,
    GetHomeStats,
    GetMeProfile,
    GetMyProgramSchedules,
    GetMyPrograms,
    GetMyTodaySchedules,
    GetPublicPrograms,
    GetReportOverview,
    RestartTraining,
    StartTraining,
} from "../controllers/UserControllers.js";
import {
    RegisterDeviceToken,
    RemoveDeviceToken,
    GetNotifications,
    GetUnreadCount,
    MarkAsRead,
    MarkAllAsRead,
    GetNotificationPreferences,
    UpdateNotificationPreferences,
} from "../controllers/NotificationControllers.js";
import {
    USER_READ,
    USER_WRITE,
    USER_HEAVY,
    TRAINING_TIME,
} from "../middleware/rate-limit/index.js";

const router = express.Router();

// Profil & Program Pengguna
router.get("/me/profile", VerifyUser, USER_READ, GetMeProfile);
router.get("/me/programs", VerifyUser, USER_READ, GetMyPrograms);
router.get("/me/public-programs", VerifyUser, USER_READ, GetPublicPrograms);
router.post("/me/programs/:programId/enroll", VerifyUser, USER_WRITE, EnrollPublicProgram);
router.get("/me/programs/:programId/schedules", VerifyUser, USER_READ, GetMyProgramSchedules);
router.get("/me/schedules/today", VerifyUser, USER_READ, GetMyTodaySchedules);

// Latihan Pengguna
router.get("/api/get-all-completed-training", VerifyUser, USER_READ, getAllUserCompletedTraining);
router.get("/api/get-all-completed-training-by-date/:date", VerifyUser, USER_READ, getAllUserCompletedTrainingByDate);
router.post("/api/start-training/:trainingId", VerifyUser, USER_WRITE, StartTraining);
router.put("/api/restart-training", VerifyUser, USER_WRITE, RestartTraining);
router.put("/api/finish-exercise/:exerciseId", VerifyUser, USER_WRITE, FinishExercise);
router.post("/api/complete-training/:trainingId", VerifyUser, USER_WRITE, CompleteTraining);
router.get("/api/check-completion-status/:trainingId", VerifyUser, USER_READ, checkCompletionStatus);
router.get("/api/get-in-progress-training", VerifyUser, USER_READ, getAllUserInProgressTraining);
router.get("/api/stats", VerifyUser, USER_HEAVY, GetHomeStats);
router.put("/api/training-time/:trainingId", VerifyUser, TRAINING_TIME, AddTrainingTime);
router.get("/api/report/overview", VerifyUser, USER_HEAVY, GetReportOverview);
router.get("/api/get-in-progress-exercise", VerifyUser, USER_READ, getAllUserInProgressExercise);

// Notifikasi & FCM
router.post("/api/notifications/device-token", VerifyUser, USER_WRITE, RegisterDeviceToken);
router.delete("/api/notifications/device-token", VerifyUser, RemoveDeviceToken);
router.get("/api/notifications", VerifyUser, USER_READ, GetNotifications);
router.get("/api/notifications/unread-count", VerifyUser, GetUnreadCount);
router.get("/api/notifications/preferences", VerifyUser, GetNotificationPreferences);
router.put("/api/notifications/preferences", VerifyUser, UpdateNotificationPreferences);
router.put("/api/notifications/read-all", VerifyUser, MarkAllAsRead);
router.put("/api/notifications/:notificationId/read", VerifyUser, MarkAsRead);

export default router;
