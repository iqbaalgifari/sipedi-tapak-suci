import jsonwebtoken from "jsonwebtoken";
import User from "../models/UsersModel.js";

const jwt = jsonwebtoken;

const authenticate = (audience, allowedRole) => async (req, res, next) => {
    try {
        const token = req.headers.authorization?.split(" ")[1];
        if (!token) {
            return res.status(401).json({ status: 401, code: "ACCESS_TOKEN_MISSING", message: "Akses ditolak. Silakan masuk terlebih dahulu." });
        }

        const decoded = jwt.verify(token, process.env.ACCESS_TOKEN, { audience });

        if (decoded.role !== allowedRole) {
            return res.status(403).json({ status: 403, message: "Anda tidak memiliki akses ke API ini." });
        }

        const user = await User.findByPk(decoded.id, { attributes: ["id", "activation_status", "role"] });
        if (!user) {
            return res.status(401).json({ status: 401, code: "ACCESS_TOKEN_INVALID", message: "Akun tidak ditemukan." });
        }
        if (user.activation_status === "Inactive") {
            return res.status(403).json({ status: 403, code: "ACCOUNT_INACTIVE", message: "Akun dinonaktifkan oleh pelatih." });
        }

        req.user = decoded; // { id, username, email, role, aud }
        next();
    } catch (error) {
        const code = error.name === "TokenExpiredError" ? "ACCESS_TOKEN_EXPIRED" : "ACCESS_TOKEN_INVALID";
        return res.status(401).json({ status: 401, code, message: "Token tidak valid atau sudah kedaluwarsa." });
    }
};

export const VerifyUser = authenticate("app", "User");
export const VerifyAdmin = authenticate("admin", "Admin");

export const VerifyAccessToken = (req, res, next) => {
    try {
        const token = req.headers.authorization?.split(" ")[1];
        if (!token) {
            return res.status(401).json({ status: 401, code: "ACCESS_TOKEN_MISSING", message: "Token tidak ditemukan." });
        }

        const decoded = jwt.verify(token, process.env.ACCESS_TOKEN);
        req.user = decoded;
        next();
    } catch (error) {
        const code = error.name === "TokenExpiredError" ? "ACCESS_TOKEN_EXPIRED" : "ACCESS_TOKEN_INVALID";
        return res.status(401).json({ status: 401, code, message: "Token tidak valid atau sudah kedaluwarsa." });
    }
};

export const OptionalVerifyAccessToken = (req, res, next) => {
    const token = req.headers.authorization?.split(" ")[1];
    if (!token) {
        if (req.headers["x-client-platform"] === "admin") {
            return res.status(401).json({ status: 401, code: "ACCESS_TOKEN_MISSING", message: "Token tidak ditemukan." });
        }
        req.user = null;
        return next();
    }

    try {
        const decoded = jwt.verify(token, process.env.ACCESS_TOKEN);
        req.user = decoded;
        next();
    } catch (error) {
        const code = error.name === "TokenExpiredError" ? "ACCESS_TOKEN_EXPIRED" : "ACCESS_TOKEN_INVALID";
        return res.status(401).json({ status: 401, code, message: "Token tidak valid atau sudah kedaluwarsa." });
    }
};
