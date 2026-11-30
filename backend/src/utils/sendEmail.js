import nodemailer from "nodemailer";
import ApiError from "./ApiError.js";

let transporter;
const getTransporter = () => {
    if (transporter) return transporter;
    const { EMAIL_USER, EMAIL_PASSWORD, EMAIL_HOST, EMAIL_PORT } = process.env;
    if (!EMAIL_USER || !EMAIL_PASSWORD) return null;
    transporter = EMAIL_HOST
        ? nodemailer.createTransport({
              host: EMAIL_HOST,
              port: Number(EMAIL_PORT) || 587,
              secure: Number(EMAIL_PORT) === 465,
              auth: { user: EMAIL_USER, pass: EMAIL_PASSWORD }
          })
        : nodemailer.createTransport({ service: "gmail", auth: { user: EMAIL_USER, pass: EMAIL_PASSWORD } });
    return transporter;
};

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

export const sendOtpEmail = async ({ to, name, otp, shopName = "Repair Shop" }) => {
    const t = getTransporter();
    if (!t) {
        if (process.env.NODE_ENV === "production") {
            throw new ApiError(500, "Email service is not configured");
        }
        // Development only: no SMTP creds -> print the code to the server console.
        console.log(`[DEV EMAIL] OTP for ${to}: ${otp}`);
        return { dev: true };
    }
    const from = process.env.EMAIL_FROM || `"${shopName}" <${process.env.EMAIL_USER}>`;
    try {
        await t.sendMail({
            from,
            to,
            subject: `${otp} is your ${shopName} verification code`,
            text: `Hi ${name || ""},\n\nYour verification code is ${otp}. It expires in 10 minutes.\nIf you did not request this, ignore this email.`,
            html: `<div style="font-family:Arial,sans-serif;max-width:480px;margin:auto;padding:24px;border:1px solid #e5e7eb;border-radius:12px">
<h2 style="margin:0 0 8px;color:#0f172a">${esc(shopName)}</h2>
<p style="color:#475569">Hi ${esc(name || "there")}, use this code to verify your account:</p>
<div style="font-size:34px;letter-spacing:10px;font-weight:700;text-align:center;padding:16px;background:#f1f5f9;border-radius:10px;color:#0369a1">${esc(otp)}</div>
<p style="color:#64748b;font-size:13px">This code expires in 10 minutes. If you didn't request it, you can safely ignore this email.</p></div>`
        });
    } catch (err) {
        console.error("Email send failed:", err.message);
        throw new ApiError(502, "Could not send the verification email. Please try again shortly.");
    }
    return { dev: false };
};

// Generic plain alert email (used for new-request alerts). Never throws; returns true/false.
export const sendMail = async ({ to, subject, text }) => {
    const t = getTransporter();
    if (!t || !to) return false;
    const from = process.env.EMAIL_FROM || `"Shop alerts" <${process.env.EMAIL_USER}>`;
    try {
        await t.sendMail({ from, to, subject, text });
        return true;
    } catch (err) {
        console.error("Alert email failed:", err.message);
        return false;
    }
};
