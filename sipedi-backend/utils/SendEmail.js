// utils/SendEmail.js
import "dotenv/config"
import nodemailer from "nodemailer";
import { notifyEmailFailed } from "./AdminNotificationService.js";

// Dibuat sekali dan dipakai ulang, bukan dibuat baru di setiap pengiriman
const transporter = nodemailer.createTransport({
    service: "gmail",
    auth: {
        user: process.env.EMAIL_USER, // your email
        pass: process.env.EMAIL_PASS, // your email app password (not normal password)
    },
});

// html bersifat opsional: pemanggil lama SendEmail(to, subject, body) tetap berfungsi
const SendEmail = async (to, subject, text, html) => {
    try {
        
        await transporter.sendMail({
            from: `"Sipedi Tapak Suci" <${process.env.EMAIL_USER}>`,
            to,
            subject,
            text,
            ...(html ? { html } : {}),
        });


    } catch (error) {
        
        console.error("[email] gagal mengirim:", error.message)
        notifyEmailFailed({ recipient: to, subject, reason: error.message })
        throw error

    }

};

export default SendEmail;