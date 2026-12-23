import express from "express";
import cors from "cors";
import db from "./config/db.js";
import "./models/associations.js";
import { ensureAdminScopeSchema } from "./config/ensureAdminScopeSchema.js";
import AuthRoutes from "./routes/AuthRoutes.js";
import { configDotenv } from "dotenv";
import fileupload from "express-fileupload";
import AdminRoutes from "./routes/AdminRoutes.js";
import UserRoutes from "./routes/UserRoutes.js";
import PublicRoutes from "./routes/PublicRoutes.js";
import { MAX_VIDEO_SIZE } from "./utils/FileValidator.js";
import cookieParser from "cookie-parser";
import { startNotificationJobs } from "./jobs/NotificationJobs.js";
import { startAdminNotificationJobs } from "./jobs/AdminNotificationJobs.js";
import { GLOBAL_IP, initRateLimit, closeRateLimit } from "./middleware/rate-limit/index.js";

configDotenv();
const app = express();

app.set("trust proxy", process.env.BEHIND_CLOUDFLARE === "true" ? "loopback" : false);

const PORT = Number(process.env.PORT) || 4000;
const HOST = process.env.HOST ?? "0.0.0.0";

app.use(
    cors({
        origin: [
            process.env.ADMIN_URL,
            process.env.LANDING_PAGE,
            process.env.PWA_URL,
            "http://localhost:5173",
            "http://localhost:3000", 
        ],
        credentials: true,
    })
);

app.use(GLOBAL_IP);
app.use(express.json());
app.use(
    cookieParser(),
    fileupload({
        useTempFiles: true,
        limits: { fileSize: MAX_VIDEO_SIZE },
        tempFileDir: "/tmp/",
        abortOnLimit: true,
        limitHandler: (_req, res) => {
            res.status(413).json({ status: 413, message: "Ukuran file terlalu besar!" });
        },
    })
);

app.use(AuthRoutes);
app.use(AdminRoutes);
app.use(UserRoutes);
app.use(PublicRoutes);

app.get("/", async (_req, res) => {
    res.send("Selamat datang di backend Sipedi Tapak Suci");
});

app.get("/health", async (_req, res) => {
    res.send("Server dalam kondisi sehat");
});

const startServer = async () => {
    try {
        await db.authenticate();
        console.log("\n\nDatabase terhubung\n\n");

        await db.sync();
        await ensureAdminScopeSchema();
        await initRateLimit();

        const server = app.listen(PORT, HOST, () => {
            console.log(`Server berjalan pada ${HOST}:${PORT}`);
            startNotificationJobs();
            startAdminNotificationJobs();
        });

        const shutdown = (signal) => {
            console.log(`${signal} diterima, menutup server...`);
            server.close(async () => {
                await closeRateLimit();
                await db.close();
                process.exit(0);
            });
            setTimeout(() => process.exit(1), 10_000).unref();
        };
        process.on("SIGTERM", () => shutdown("SIGTERM"));
        process.on("SIGINT", () => shutdown("SIGINT"));
    } catch (error) {
        console.error("Gagal menjalankan server:", error);
        process.exit(1);
    }
};

startServer();
