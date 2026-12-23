import { OAuth2Client } from "google-auth-library";
import User from "../models/UsersModel.js";
import Password from "../models/PasswordsModel.js";
import Email from "../models/EmailsModel.js";
import Class from "../models/ClassModel.js";
import AgeGroup from "../models/AgeGroupModel.js";
import WeightClass from "../models/WeightClassModel.js";
import SeniCategory from "../models/SeniCategoryModel.js";
import ClassMember from "../models/ClassMemberModel.js";
import argon2 from "argon2";
import Token from "../models/RefreshTokensModel.js";
import jsonwebtoken from "jsonwebtoken";
import Otp from "../models/OtpModel.js";
import otpGenerator from "otp-generator";
import SendEmail from "../utils/SendEmail.js";
import cloudinary from "../config/cloudinary.js";
import {
    ADMIN_ROLES,
    ACCESS_TOKEN_EXPIRES,
    REFRESH_TOKEN_EXPIRES,
    REFRESH_COOKIE_MAX_AGE,
    refreshCookieBase,
} from "../utils/AuthConfig.js";
import { Op, fn, col, where as sqlWhere } from "sequelize";
import { pickDefined } from "../utils/BulkHelper.js";
import { deleteFromCloudinary } from "../utils/CloudinaryHelper.js";
import { MAX_IMAGE_SIZE, checkFileSize } from "../utils/FileValidator.js";
import crypto from "crypto";
import { changeEmailOtpEmail, otpEmail, resetPasswordEmailAdmin } from "../utils/EmailTemplate.js";
import { recordLoginFailure, consumeOtpSend, recordOtpFailure, clearOtpAttempts, argonLimit } from "../middleware/rate-limit/index.js";
import db from "../config/db.js";
import GoogleAccount from "../models/GoogleAccountModel.js";
import "dotenv/config";

const allowedTypes = ["image/jpg", "image/jpeg", "image/png"];
const jwt = jsonwebtoken;
const stripSlash = (url) => String(url || "").replace(/\/+$/, "");

const resetBaseUrl = () => stripSlash(process.env.ADMIN_URL);

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const OTP_TTL_MS = 3 * 60 * 1000;

const hashOtp = (scope, email, otp) =>
    crypto
        .createHmac("sha256", process.env.OTP_SECRET)
        .update(`${scope}|${String(email).trim().toLowerCase()}|${String(otp).trim()}`)
        .digest("hex");

const saveOtp = async (scope, email, otp, platform) => {
    await Otp.destroy({ where: { email } });
    await Otp.create({
        email,
        otp_code: hashOtp(scope, email, otp),
        platform,
        expiresAt: new Date(Date.now() + OTP_TTL_MS),
    });
};

const GOOGLE_CLIENT_IDS = (process.env.GOOGLE_CLIENT_IDS ?? "")
    .split(",")
    .map((id) => id.trim())
    .filter(Boolean);

const googleClient = new OAuth2Client();

const verifyGoogleToken = async (idToken) => {
    const ticket = await googleClient.verifyIdToken({
        idToken,
        audience: GOOGLE_CLIENT_IDS,
    });
    return ticket.getPayload();
};

const issueTokens = async (user, email, platform) => {
    const payload = { id: user.id, username: user.username, email, role: user.role };

    const refreshToken = jwt.sign(payload, process.env.REFRESH_TOKEN, {
        expiresIn: REFRESH_TOKEN_EXPIRES,
        audience: platform,
    });
    const accessToken = jwt.sign(payload, process.env.ACCESS_TOKEN, {
        expiresIn: ACCESS_TOKEN_EXPIRES,
        audience: platform,
    });

    const tokenRow = await Token.findOne({ where: { uid: user.id } });
    if (tokenRow) {
        await tokenRow.update({ refreshToken });
    } else {
        await Token.create({ refreshToken, uid: user.id });
    }

    return { accessToken, refreshToken };
};

const findRegisteredGoogleUser = async ({ sub, email, name, picture }, platform) => {
    let user = null;
    let accountEmail = null;
    let needLink = false;
    let isNewUser = false;

    const googleAcc = await GoogleAccount.findOne({ where: { google_id: sub } });
    if (googleAcc) {
        user = await User.findByPk(googleAcc.uid);
        if (user) {
            const emailRow = await Email.findOne({ where: { uid: user.id } });
            accountEmail = emailRow?.email ?? email;
        }
    } else {
        const emailRow = await Email.findOne({
            where: sqlWhere(fn("lower", col("email")), email),
        });
        if (emailRow) {
            user = await User.findByPk(emailRow.uid);
            accountEmail = emailRow.email;
            needLink = true;
        }
    }

    if (!user) {
        if (platform === "admin") {
            return {
                error: {
                    status: 403,
                    message: "Email admin belum terdaftar.",
                },
            };
        }

        const displayName =
            (typeof name === "string" && name.trim()) ||
            email.split("@")[0] ||
            "Pesilat Tapak Suci";

        user = await db.transaction(async (t) => {
            const created = await User.create(
                {
                    id: crypto.randomUUID(),
                    username: displayName.slice(0, 120),
                    role: "User",
                    activation_status: "Active",
                    registered_by: null,
                    image: typeof picture === "string" && picture.trim() ? picture.trim() : null,
                },
                { transaction: t }
            );
            await Email.create({ email, uid: created.id }, { transaction: t });
            await GoogleAccount.create({ google_id: sub, uid: created.id }, { transaction: t });
            await Token.create({ refreshToken: null, uid: created.id }, { transaction: t });
            return created;
        });

        accountEmail = email;
        needLink = false;
        isNewUser = true;
    }

    const isAdmin = ADMIN_ROLES.includes(user.role);
    if (platform === "app" && isAdmin) {
        return { error: { status: 403, message: "Akun pelatih/admin tidak dapat masuk ke aplikasi pengguna." } };
    }
    if (platform === "admin" && !isAdmin) {
        return { error: { status: 403, message: "Akun ini tidak memiliki akses ke panel pelatih." } };
    }

    if (user.activation_status === "Inactive") {
        return { error: { status: 403, message: "Akun dinonaktifkan oleh pelatih." } };
    }

    if (needLink) {
        await GoogleAccount.create({ google_id: sub, uid: user.id });
    }

    return { user, email: accountEmail, isNewUser };
};

export const GoogleAuth = async (req, res) => {
    try {
        const { id_token } = req.body;
        const platform = req.headers["x-client-platform"];

        if (!id_token || typeof id_token !== "string") {
            return res.status(400).json({ status: 400, message: "Token Google wajib dikirim." });
        }
        if (!["app", "admin"].includes(platform)) {
            return res.status(400).json({ status: 400, message: "Platform klien tidak valid." });
        }

        let payload;
        try {
            payload = await verifyGoogleToken(id_token);
        } catch (err) {
            console.error("Google verify error:", err.message);
            return res.status(401).json({ status: 401, message: "Token Google tidak valid." });
        }

        if (!payload?.sub || !payload?.email || !payload.email_verified) {
            return res.status(401).json({ status: 401, message: "Email Google belum terverifikasi." });
        }

        const googleData = {
            sub: payload.sub,
            email: payload.email.trim().toLowerCase(),
            name: payload.name,
            picture: payload.picture,
        };

        const result = await findRegisteredGoogleUser(googleData, platform);
        if (result.error) {
            return res.status(result.error.status).json({
                status: result.error.status,
                message: result.error.message,
            });
        }

        const { user, email, isNewUser } = result;
        const { accessToken, refreshToken } = await issueTokens(user, email, platform);

        const data = {
            is_new_user: Boolean(isNewUser),
            access_token: accessToken,
            expires_in: ACCESS_TOKEN_EXPIRES,
            user: {
                id: user.id,
                username: user.username,
                email,
                role: user.role,
                image: user.image,
                provider: "google",
            },
        };

        if (platform === "admin") {
            res.cookie("refreshToken", refreshToken, {
                ...refreshCookieBase,
                maxAge: REFRESH_COOKIE_MAX_AGE,
            });
        } else {
            data.refresh_token = refreshToken;
        }

        return res.status(200).json({
            status: 200,
            message: "Berhasil masuk dengan Google.",
            data,
        });
    } catch (error) {
        console.error("Internal server 500 error!", error);
        return res.status(500).json({ status: 500, message: "Terjadi kesalahan pada server." });
    }
};

export const Register = async (_req, res) => {
    return res.status(403).json({
        status: 403,
        message: "Pendaftaran mandiri dinonaktifkan. Hubungi pelatih untuk mendaftarkan akun Anda.",
    });
};

export const Login = async (req, res) => {
    try {
        const { email, password } = req.body;
        const platform = req.headers["x-client-platform"];

        if (platform !== "admin") {
            return res.status(403).json({
                status: 403,
                message: "Masuk ke aplikasi hanya menggunakan akun Google yang sudah didaftarkan pelatih.",
            });
        }

        const normalizedEmail = String(email || "").trim().toLowerCase();
        const findEmail = await Email.findOne({ where: sqlWhere(fn("lower", col("email")), normalizedEmail) });
        if (!findEmail) {
            return res.status(404).json({ status: 404, message: "Email belum terdaftar.", data: { email: normalizedEmail } });
        }

        const id = findEmail.uid;
        const userDetails = await User.findOne({ where: { id } });
        if (!userDetails) {
            return res.status(404).json({ status: 404, message: "Akun tidak ditemukan." });
        }

        if (!ADMIN_ROLES.includes(userDetails.role)) {
            return res.status(403).json({ status: 403, message: "Hanya akun pelatih/admin yang dapat masuk di sini." });
        }
        if (userDetails.activation_status === "Inactive") {
            return res.status(403).json({ status: 403, message: "Akun dinonaktifkan." });
        }

        const findPassword = await Password.findOne({ where: { uid: id } });
        if (!findPassword) {
            await recordLoginFailure(req, normalizedEmail);
            return res.status(400).json({
                status: 400,
                message: "Akun ini menggunakan login Google.",
            });
        }

        const matchedPassword = await argonLimit(() => argon2.verify(findPassword.password, password));
        if (!matchedPassword) {
            await recordLoginFailure(req, normalizedEmail);
            return res.status(400).json({
                status: 400,
                message: "Email atau kata sandi salah.",
            });
        }

        if (!(await consumeOtpSend(req, res, { email: normalizedEmail }))) return;

        const otp = otpGenerator.generate(6, {
            digits: true,
            lowerCaseAlphabets: false,
            upperCaseAlphabets: false,
            specialChars: false,
            alphabets: false,
        });
        await saveOtp("auth", normalizedEmail, otp, "admin");

        const mail = otpEmail({ code: otp, name: userDetails.username, purpose: "login", platform: "admin", expiresInMinutes: 3 });
        await SendEmail(normalizedEmail, mail.subject, mail.text, mail.html);

        return res.status(201).json({
            status: 201,
            message: "Kode OTP telah dikirim ke email Anda. Silakan verifikasi untuk masuk.",
        });
    } catch (error) {
        console.error("Internal server 500 error!", error);
        return res.status(500).json({ status: 500, message: "Terjadi kesalahan pada server." });
    }
};

export const ForgotPassword = async (req, res) => {
    try {
        const { email } = req.body;
        const platform = req.headers["x-client-platform"];
        if (platform === "app") {
            return res.status(403).json({
                status: 403,
                message: "Masuk ke aplikasi hanya menggunakan akun Google.",
            });
        }

        const sameResponse = () =>
            res.status(200).json({
                status: 200,
                message: "Jika email terdaftar sebagai pelatih/admin, tautan atur ulang kata sandi telah dikirim.",
            });

        if (!email) {
            return res.status(400).json({ status: 400, message: "Email wajib diisi." });
        }

        const normalizedEmail = String(email).trim().toLowerCase();
        const isEmailExisted = await Email.findOne({ where: sqlWhere(fn("lower", col("email")), normalizedEmail) });
        if (!isEmailExisted) return sameResponse();

        const uid = isEmailExisted.uid;
        const user = await User.findOne({ where: { id: uid } });
        const stored = await Password.findOne({ where: { uid } });
        if (!user || !stored || !ADMIN_ROLES.includes(user.role)) return sameResponse();

        const resetToken = jwt.sign(
            { uid, username: user.username, purpose: "reset-password" },
            process.env.RESET_TOKEN + stored.password,
            { expiresIn: "15m" }
        );

        const mail = resetPasswordEmailAdmin({
            name: user.username,
            resetUrl: `${resetBaseUrl()}/atur-ulang-kata-sandi/${encodeURIComponent(resetToken)}`,
            expiresInMinutes: 15,
        });
        await SendEmail(normalizedEmail, mail.subject, mail.text, mail.html);

        return sameResponse();
    } catch (error) {
        console.error("Internal server 500 error!", error);
        return res.status(500).json({ status: 500, message: "Terjadi kesalahan pada server." });
    }
};

export const VerifyOtp = async (req, res) => {
    try {
        const { email, otp } = req.body;
        const normalizedEmail = String(email || "").trim().toLowerCase();

        const findEmail = await Email.findOne({ where: sqlWhere(fn("lower", col("email")), normalizedEmail) });
        if (!findEmail) {
            return res.status(404).json({ status: 404, message: "Data akun tidak ditemukan." });
        }
        const id = findEmail.uid;

        const otpCode = await Otp.findOne({ where: { email: normalizedEmail } });
        if (!otpCode) {
            return res.status(404).json({ status: 404, message: "Kode OTP tidak ditemukan. Silakan masuk ulang." });
        }

        if (otpCode.platform !== "admin") {
            return res.status(403).json({ status: 403, message: "Verifikasi OTP hanya untuk panel pelatih." });
        }

        if (hashOtp("auth", normalizedEmail, otp) !== otpCode.otp_code) {
            const blocked = await recordOtpFailure(req, res, {
                scope: "auth",
                email: normalizedEmail,
                onExhausted: async () => {
                    await Otp.destroy({ where: { email: normalizedEmail } });
                },
            });
            if (blocked) return;
            return res.status(400).json({ status: 400, message: "Kode OTP tidak sesuai. Silakan coba lagi." });
        }

        if (otpCode.expiresAt < new Date()) {
            await Otp.destroy({ where: { email: normalizedEmail } });
            return res.status(400).json({ status: 400, message: "Kode OTP sudah kedaluwarsa. Silakan masuk ulang." });
        }

        await Otp.destroy({ where: { email: normalizedEmail } });

        const userDetails = await User.findOne({ where: { id } });
        if (!userDetails || !ADMIN_ROLES.includes(userDetails.role)) {
            return res.status(403).json({ status: 403, message: "Akun ini tidak memiliki akses ke panel pelatih." });
        }
        if (userDetails.activation_status === "Inactive") {
            return res.status(403).json({ status: 403, message: "Akun dinonaktifkan." });
        }

        const { accessToken, refreshToken } = await issueTokens(userDetails, normalizedEmail, "admin");
        await clearOtpAttempts(req, { scope: "auth", email: normalizedEmail });

        res.cookie("refreshToken", refreshToken, {
            ...refreshCookieBase,
            maxAge: REFRESH_COOKIE_MAX_AGE,
        });

        return res.status(201).json({
            status: 201,
            message: "Kode OTP terverifikasi. Berhasil masuk.",
            data: {
                id: userDetails.id,
                username: userDetails.username,
                email: normalizedEmail,
                role: userDetails.role,
                accessToken,
            },
        });
    } catch (error) {
        console.error("Internal server 500 error!", error);
        return res.status(500).json({ status: 500, message: "Terjadi kesalahan pada server." });
    }
};

export const Logout = async (req, res) => {
    try {
        const platform = req.headers["x-client-platform"];

        if (platform === "admin") {
            const refreshToken = req.cookies?.refreshToken;
            if (refreshToken) {
                try {
                    const decoded = jwt.verify(refreshToken, process.env.REFRESH_TOKEN);
                    await Token.update({ refreshToken: null }, { where: { uid: decoded.id, refreshToken } });
                } catch {
                    // abaikan token rusak/kedaluwarsa
                }
            }
            res.clearCookie("refreshToken", refreshCookieBase);
            return res.status(200).json({ status: 200, message: "Berhasil keluar." });
        }

        const token = req.headers.authorization?.split(" ");
        const accessToken = token?.[1];
        if (!accessToken) {
            return res.status(401).json({ status: 401, message: "Token tidak ditemukan." });
        }

        const decoded = jwt.verify(accessToken, process.env.ACCESS_TOKEN, { ignoreExpiration: true });
        const { id } = decoded;

        const user = await Token.findOne({ where: { uid: id } });
        if (!user) {
            return res.status(404).json({ status: 404, message: "Sesi tidak ditemukan." });
        }

        await Token.update({ refreshToken: null }, { where: { uid: id } });
        return res.status(201).json({ status: 201, message: "Berhasil keluar." });
    } catch (error) {
        console.error("Internal server 500 error!", error);
        return res.status(500).json({ status: 500, message: "Terjadi kesalahan pada server." });
    }
};

export const refreshTokenAPI = async (req, res) => {
    try {
        const platform = req.headers["x-client-platform"];
        if (!["app", "admin"].includes(platform)) {
            return res.status(400).json({ status: 400, message: "Platform klien tidak valid." });
        }

        const refreshToken = platform === "admin" ? req.cookies?.refreshToken : req.body?.refreshToken;
        if (!refreshToken) {
            return res.status(401).json({ status: 401, code: "REFRESH_TOKEN_MISSING", message: "Token tidak ditemukan." });
        }

        let decoded;
        try {
            decoded = jwt.verify(refreshToken, process.env.REFRESH_TOKEN, { audience: platform });
        } catch {
            if (platform === "admin") res.clearCookie("refreshToken", refreshCookieBase);
            return res.status(401).json({ status: 401, code: "REFRESH_TOKEN_INVALID", message: "Token tidak valid." });
        }

        const { id, username, email, role } = decoded;

        const [stored, user] = await Promise.all([
            Token.findOne({ where: { uid: id, refreshToken } }),
            User.findByPk(id, { attributes: ["id", "username", "role", "activation_status"] }),
        ]);
        if (!user) {
            if (platform === "admin") res.clearCookie("refreshToken", refreshCookieBase);
            return res.status(401).json({ status: 401, code: "REFRESH_TOKEN_INVALID", message: "Token tidak valid." });
        }

        if (user.activation_status === "Inactive") {
            await Token.update({ refreshToken: null }, { where: { uid: id } });
            if (platform === "admin") res.clearCookie("refreshToken", refreshCookieBase);
            return res.status(403).json({ status: 403, code: "ACCOUNT_INACTIVE", message: "Akun dinonaktifkan oleh pelatih." });
        }

        if (!stored) {
            if (platform === "admin") res.clearCookie("refreshToken", refreshCookieBase);
            return res.status(401).json({ status: 401, code: "REFRESH_TOKEN_INVALID", message: "Token tidak valid." });
        }

        const accessToken = jwt.sign(
            { id: user.id, username: user.username, email, role: user.role },
            process.env.ACCESS_TOKEN,
            { expiresIn: ACCESS_TOKEN_EXPIRES, audience: platform }
        );

        return res.status(200).json({
            status: 200,
            message: "Token berhasil diperbarui.",
            data: { id: user.id, username: user.username, email, role: user.role, accessToken },
        });
    } catch (error) {
        console.error("Internal server 500 error!", error);
        return res.status(500).json({ status: 500, message: "Terjadi kesalahan pada server." });
    }
};

export const GetProfile = async (req, res) => {
    try {
        const id = req.user.id;

        const [user, stored, memberships] = await Promise.all([
            User.findOne({
                where: { id },
                attributes: { exclude: ["createdAt", "updatedAt"] },
                include: [
                    { model: Email, as: "email", attributes: { exclude: ["uid", "id", "createdAt", "updatedAt"] } },
                ],
            }),
            Password.findOne({ where: { uid: id } }),
            ClassMember.findAll({
                where: { user_id: id },
                include: [
                    { model: Class, as: "class", attributes: ["id", "class_name", "class_type", "class_image"] },
                    { model: AgeGroup, as: "age_group", attributes: ["id", "age_group_name", "age_group_image"] },
                    { model: WeightClass, as: "weight_class", attributes: ["id", "weight_class_name", "min_weight_kg", "max_weight_kg"] },
                    { model: SeniCategory, as: "seni_category", attributes: ["id", "category_name"] },
                ],
                order: [["createdAt", "ASC"]],
            }),
        ]);

        if (!user) {
            return res.status(404).json({ status: 404, message: "Data pengguna tidak ditemukan." });
        }

        const classes = memberships.map((m) => ({
            id: m.id,
            class_id: m.class_id,
            class_name: m.class?.class_name ?? null,
            class_type: m.class?.class_type ?? null,
            class_image: m.class?.class_image ?? null,
            age_group_id: m.age_group_id,
            age_group_name: m.age_group?.age_group_name ?? null,
            weight_class_id: m.weight_class_id ?? null,
            weight_class_name: m.weight_class?.weight_class_name ?? null,
            min_weight_kg: m.weight_class ? Number(m.weight_class.min_weight_kg) : null,
            max_weight_kg: m.weight_class ? Number(m.weight_class.max_weight_kg) : null,
            seni_category_id: m.seni_category_id ?? null,
            seni_category_name: m.seni_category?.category_name ?? null,
        }));

        const json = user.toJSON();
        delete json.id;

        return res.status(200).json({
            status: 200,
            message: "Berhasil mengambil profil pengguna.",
            data: {
                ...json,
                password_changed_at: stored?.updatedAt ?? null,
                classes,
            },
        });
    } catch (error) {
        console.error("Internal server 500 error", error);
        return res.status(500).json({ status: 500, message: "Terjadi kesalahan pada server." });
    }
};

export const ResetPassword = async (req, res) => {
    try {
        const { newPassword, confirmPassword } = req.body;
        const token = req.headers.authorization?.split(" ")[1];

        if (!token) {
            return res.status(401).json({ status: 401, code: "RESET_TOKEN_MISSING", message: "Token tidak ditemukan." });
        }
        if (!newPassword || !confirmPassword) {
            return res.status(400).json({ status: 400, message: "Semua kolom wajib diisi." });
        }
        if (newPassword !== confirmPassword) {
            return res.status(400).json({ status: 400, message: "Kata sandi tidak cocok." });
        }
        if (newPassword.length < 8) {
            return res.status(400).json({ status: 400, message: "Kata sandi minimal 8 karakter." });
        }

        const invalid = () =>
            res.status(401).json({
                status: 401,
                code: "RESET_TOKEN_INVALID",
                message: "Tautan atur ulang tidak valid atau sudah kedaluwarsa.",
            });

        const unverified = jwt.decode(token);
        if (!unverified?.uid) return invalid();

        const stored = await Password.findOne({ where: { uid: unverified.uid } });
        if (!stored) return invalid();

        let decoded;
        try {
            decoded = jwt.verify(token, process.env.RESET_TOKEN + stored.password);
        } catch (err) {
            if (err.name === "TokenExpiredError") {
                return res.status(401).json({
                    status: 401,
                    code: "RESET_TOKEN_EXPIRED",
                    message: "Tautan atur ulang sudah kedaluwarsa.",
                });
            }
            return invalid();
        }

        if (decoded.purpose !== "reset-password") return invalid();

        const hashedPassword = await argonLimit(() => argon2.hash(newPassword));
        await Password.update({ password: hashedPassword }, { where: { uid: decoded.uid } });
        await Token.update({ refreshToken: null }, { where: { uid: decoded.uid } });

        return res.status(200).json({ status: 200, message: "Kata sandi berhasil diperbarui." });
    } catch (error) {
        console.error("Internal server 500 error", error);
        return res.status(500).json({ status: 500, message: "Terjadi kesalahan pada server." });
    }
};

export const ChangePassword = async (req, res) => {
    try {
        const id = req.user.id;
        const { oldPassword, newPassword } = req.body;

        if (!oldPassword || !newPassword) {
            return res.status(400).json({ status: 400, message: "Semua kolom wajib diisi." });
        }
        if (newPassword.length < 8) {
            return res.status(400).json({ status: 400, message: "Kata sandi minimal 8 karakter." });
        }
        if (oldPassword === newPassword) {
            return res.status(400).json({ status: 400, message: "Kata sandi baru harus berbeda dari yang lama." });
        }

        const stored = await Password.findOne({ where: { uid: id } });
        if (!stored) {
            return res.status(404).json({ status: 404, message: "Data akun tidak ditemukan." });
        }

        const matched = await argonLimit(() => argon2.verify(stored.password, oldPassword));
        if (!matched) {
            return res.status(400).json({ status: 400, message: "Kata sandi saat ini salah." });
        }

        const hashedPassword = await argonLimit(() => argon2.hash(newPassword));
        await Password.update({ password: hashedPassword }, { where: { uid: id } });
        await Token.update({ refreshToken: null }, { where: { uid: id } });

        if (req.user.aud === "admin") res.clearCookie("refreshToken", refreshCookieBase);

        return res.status(200).json({
            status: 200,
            message: "Kata sandi berhasil diubah. Silakan masuk kembali.",
        });
    } catch (error) {
        console.error("Internal server 500 error", error);
        return res.status(500).json({ status: 500, message: "Terjadi kesalahan pada server." });
    }
};

export const RequestChangeEmail = async (req, res) => {
    try {
        const uid = req.user.id;
        const platform = req.user.aud === "admin" ? "admin" : "app";
        if (platform !== "admin") {
            return res.status(403).json({ status: 403, message: "Perubahan email pengguna hanya dapat dilakukan oleh pelatih." });
        }

        const newEmail = String(req.body?.newEmail ?? "").trim().toLowerCase();
        if (!newEmail) {
            return res.status(400).json({ status: 400, message: "Email wajib diisi." });
        }
        if (newEmail.length > 254 || !EMAIL_RE.test(newEmail)) {
            return res.status(400).json({ status: 400, message: "Format email tidak valid." });
        }

        const user = await User.findOne({ where: { id: uid } });
        if (!user) {
            return res.status(404).json({ status: 404, message: "Akun tidak ditemukan." });
        }

        const taken = await Email.findOne({ where: sqlWhere(fn("lower", col("email")), newEmail) });
        if (taken) {
            return res.status(400).json({ status: 400, message: "Email sudah digunakan." });
        }

        const otp = otpGenerator.generate(6, {
            digits: true,
            lowerCaseAlphabets: false,
            upperCaseAlphabets: false,
            specialChars: false,
            alphabets: false,
        });
        await saveOtp(`change-email:${uid}`, newEmail, otp, platform);

        const mail = changeEmailOtpEmail({ code: otp, name: user.username, newEmail, platform, expiresInMinutes: 3 });
        await SendEmail(newEmail, mail.subject, mail.text, mail.html);

        return res.status(200).json({
            status: 200,
            message: "Kode verifikasi telah dikirim ke email baru.",
            data: { email: newEmail },
        });
    } catch (error) {
        console.error("Internal server 500 error", error);
        return res.status(500).json({ status: 500, message: "Terjadi kesalahan pada server." });
    }
};

export const VerifyChangeEmail = async (req, res) => {
    try {
        const uid = req.user.id;
        if (req.user.aud !== "admin") {
            return res.status(403).json({ status: 403, message: "Perubahan email pengguna hanya dapat dilakukan oleh pelatih." });
        }

        const newEmail = String(req.body?.newEmail ?? "").trim().toLowerCase();
        const otp = String(req.body?.otp ?? "").trim();

        if (!newEmail || !otp) {
            return res.status(400).json({ status: 400, message: "Semua kolom wajib diisi." });
        }

        const taken = await Email.findOne({ where: sqlWhere(fn("lower", col("email")), newEmail) });
        if (taken) {
            return res.status(400).json({ status: 400, message: "Email sudah digunakan." });
        }

        const otpCode = await Otp.findOne({ where: { email: newEmail } });
        if (!otpCode) {
            return res.status(404).json({ status: 404, message: "Kode OTP tidak ditemukan." });
        }

        if (otpCode.expiresAt < new Date()) {
            await Otp.destroy({ where: { email: newEmail } });
            return res.status(400).json({ status: 400, message: "Kode OTP sudah kedaluwarsa." });
        }

        if (hashOtp(`change-email:${uid}`, newEmail, otp) !== otpCode.otp_code) {
            const blocked = await recordOtpFailure(req, res, {
                scope: "change-email",
                newEmail,
                onExhausted: async () => {
                    await Otp.destroy({ where: { email: newEmail } });
                },
            });
            if (blocked) return;
            return res.status(400).json({ status: 400, message: "Kode OTP tidak sesuai." });
        }

        await Email.update({ email: newEmail }, { where: { uid } });
        await Otp.destroy({ where: { email: newEmail } });
        await clearOtpAttempts(req, { scope: "change-email", newEmail });

        return res.status(200).json({
            status: 200,
            message: "Email berhasil diubah.",
            data: { email: newEmail },
        });
    } catch (error) {
        console.error("Internal server 500 error", error);
        return res.status(500).json({ status: 500, message: "Terjadi kesalahan pada server." });
    }
};

export const UpdateUserProfile = async (req, res) => {
    let uploadResult = null;
    try {
        const id = req.user.id;
        const { username } = req.body;
        const imageFile = req.files?.image;

        const user = await User.findOne({ where: { id } });
        if (!user) {
            return res.status(404).json({ status: 404, message: "Akun tidak ditemukan." });
        }

        if (username) {
            const matchedUsername = await User.findOne({ where: { username, id: { [Op.ne]: id } } });
            if (matchedUsername) {
                return res.status(400).json({ status: 400, message: "Nama pengguna sudah dipakai." });
            }
        }

        if (imageFile) {
            if (!allowedTypes.includes(imageFile.mimetype)) {
                return res.status(400).json({ status: 400, message: "Tipe gambar harus JPG, JPEG, atau PNG." });
            }
            const sizeError = checkFileSize(imageFile, MAX_IMAGE_SIZE, "Gambar");
            if (sizeError) {
                return res.status(400).json({ status: 400, message: sizeError });
            }
            uploadResult = await cloudinary.uploader.upload(imageFile.tempFilePath, {
                folder: "TapakSuci/user_profile",
            });
        }

        await User.update(
            pickDefined({
                username,
                image: uploadResult?.secure_url,
                user_image_id: uploadResult?.public_id,
            }),
            { where: { id } }
        );

        if (uploadResult) {
            await deleteFromCloudinary({ images: [user.user_image_id] });
        }

        return res.status(200).json({
            status: 200,
            message: "Profil berhasil diperbarui.",
            data: {
                newUsername: username ?? user.username,
                image: uploadResult?.secure_url ?? user.image,
            },
        });
    } catch (error) {
        console.error("Internal server 500 error", error);
        if (uploadResult) await deleteFromCloudinary({ images: [uploadResult.public_id] });
        return res.status(500).json({ status: 500, message: "Terjadi kesalahan pada server." });
    }
};

export const UpdateImage = async (req, res) => {
    let uploadResult = null;
    try {
        const id = req.user.id;
        const imageFile = req.files?.image;

        if (!imageFile) {
            return res.status(400).json({ status: 400, message: "Gambar wajib dipilih." });
        }
        if (!allowedTypes.includes(imageFile.mimetype)) {
            return res.status(400).json({ status: 400, message: "Tipe gambar harus JPG, JPEG, atau PNG." });
        }
        const sizeError = checkFileSize(imageFile, MAX_IMAGE_SIZE, "Gambar");
        if (sizeError) {
            return res.status(400).json({ status: 400, message: sizeError });
        }

        const user = await User.findOne({ where: { id } });
        if (!user) {
            return res.status(404).json({ status: 404, message: "Akun tidak ditemukan." });
        }

        uploadResult = await cloudinary.uploader.upload(imageFile.tempFilePath, {
            folder: "TapakSuci/user_profile",
        });

        await User.update(
            { image: uploadResult.secure_url, user_image_id: uploadResult.public_id },
            { where: { id } }
        );

        await deleteFromCloudinary({ images: [user.user_image_id] });

        return res.status(200).json({
            status: 200,
            message: "Foto profil berhasil diperbarui.",
            data: { image: uploadResult.secure_url },
        });
    } catch (error) {
        console.error("Internal server 500 error", error);
        if (uploadResult) await deleteFromCloudinary({ images: [uploadResult.public_id] });
        return res.status(500).json({ status: 500, message: "Terjadi kesalahan pada server." });
    }
};

export const DeleteImage = async (req, res) => {
    try {
        const id = req.user.id;
        const user = await User.findOne({ where: { id } });
        if (!user) {
            return res.status(404).json({ status: 404, message: "Akun tidak ditemukan." });
        }

        await User.update({ image: null, user_image_id: null }, { where: { id } });
        await deleteFromCloudinary({ images: [user.user_image_id] });

        return res.status(200).json({ status: 200, message: "Foto profil berhasil dihapus." });
    } catch (error) {
        console.error("Internal server 500 error", error);
        return res.status(500).json({ status: 500, message: "Terjadi kesalahan pada server." });
    }
};
