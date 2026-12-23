import express from "express";
import {
    GetAllTrainings,
    GetExercisesByTrainingId,
    GetTrainingDetailsByTrainingId,
    SearchTrainings,
} from "../controllers/PublicControllers.js";
import { PUBLIC_READ, PUBLIC_SEARCH } from "../middleware/rate-limit/index.js";
import { OptionalVerifyAccessToken, VerifyAccessToken } from "../middleware/Authorization.js";

const router = express.Router();

router.get("/api/trainings", VerifyAccessToken, PUBLIC_READ, GetAllTrainings);
router.get("/api/search-trainings", OptionalVerifyAccessToken, PUBLIC_SEARCH, SearchTrainings);
router.get("/api/training-detail/:trainingId", OptionalVerifyAccessToken, PUBLIC_READ, GetTrainingDetailsByTrainingId);
router.get("/api/exercises/:trainingId", OptionalVerifyAccessToken, PUBLIC_READ, GetExercisesByTrainingId);

export default router;
