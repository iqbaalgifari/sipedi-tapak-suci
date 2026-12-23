import express from "express";
import { 
    ChangePassword,
    DeleteImage, 
    ForgotPassword, 
    GetProfile, 
    GoogleAuth, 
    Login, 
    Logout, 
    refreshTokenAPI, 
    Register, 
    RequestChangeEmail, 
    ResetPassword, 
    UpdateImage, 
    UpdateUserProfile, 
    VerifyChangeEmail, 
    VerifyOtp 
} from "../controllers/AuthControllers.js";
import { ValidateLogin, ValidateRegister } from "../middleware/Validation.js";
import { VerifyAccessToken } from "../middleware/Authorization.js";
import {
  REGISTER, 
  LOGIN, 
  OTP_SEND, 
  OTP_VERIFY, 
  OTP_SEND_CHANGE_EMAIL, 
  OTP_VERIFY_CHANGE_EMAIL,
  RESET_PASSWORD, 
  PASSWORD_CHANGE, 
  ARGON_GUARD, 
  REFRESH,
  USER_READ, 
  USER_WRITE, 
  UPLOAD_USER,
  GOOGLE_AUTH, 
} from '../middleware/rate-limit/index.js';

const router = express.Router()

// Auth method
router.post("/auth/google",          GOOGLE_AUTH, GoogleAuth)
router.post('/auth/register',        ValidateRegister, REGISTER, OTP_SEND, ARGON_GUARD, Register);
router.post('/auth/login',           ValidateLogin, LOGIN, ARGON_GUARD, Login);   // OTP_SEND dipanggil dari controller (bagian 6)
router.put('/auth/forgot-password',  /* Validate */ OTP_SEND, ForgotPassword);
router.post('/auth/verify-otp',      /* Validate */ OTP_VERIFY, VerifyOtp);
router.delete('/auth/logout',        REFRESH, Logout);
router.post('/auth/refresh-token',   REFRESH, refreshTokenAPI);
router.put('/auth/reset-password',   /* Validate */ RESET_PASSWORD, ARGON_GUARD, ResetPassword);
router.post('/auth/change-email/request', VerifyAccessToken, OTP_SEND_CHANGE_EMAIL, RequestChangeEmail);
router.post('/auth/change-email/verify',  VerifyAccessToken, OTP_VERIFY_CHANGE_EMAIL, VerifyChangeEmail);
router.put('/auth/update-password',  VerifyAccessToken, PASSWORD_CHANGE, ARGON_GUARD, ChangePassword);
router.get('/profile',               VerifyAccessToken, USER_READ, GetProfile);
router.put('/profile',               VerifyAccessToken, USER_WRITE, UpdateUserProfile);
router.put('/profile/image',         VerifyAccessToken, UPLOAD_USER, UpdateImage); // sebelum multer
router.delete('/profile/image',      VerifyAccessToken, USER_WRITE, DeleteImage);

export default router