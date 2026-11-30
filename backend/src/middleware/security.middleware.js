import rateLimit from "express-rate-limit";

const limiter = (windowMs, limit, message) =>
    rateLimit({
        windowMs,
        limit,
        standardHeaders: "draft-7",
        legacyHeaders: false,
        skip: () => process.env.RATE_LIMIT_OFF === "1", // test switch only
        message: { success: false, statuscode: 429, message }
    });

// NOTE: on serverless these counters live per warm instance. They stop casual abuse;
// the OTP limits in the database (per-user) are the authoritative protection.
export const apiLimiter = limiter(15 * 60 * 1000, 600, "Too many requests, please slow down.");
export const authLimiter = limiter(15 * 60 * 1000, 30, "Too many login/register attempts. Try again in a few minutes.");
export const captchaLimiter = limiter(15 * 60 * 1000, 80, "Too many captcha requests. Please wait a few minutes.");
export const otpLimiter = limiter(15 * 60 * 1000, 20, "Too many verification attempts. Try again in a few minutes.");
export const publicFormLimiter = limiter(60 * 60 * 1000, 10, "Too many requests from this network. Please try again later.");

// Strip MongoDB operator injection ({"$gt": ""}, "a.b") from request bodies.
// (express-mongo-sanitize is incompatible with Express 5, where req.query is read-only.)
const clean = (obj, depth = 0) => {
    if (!obj || typeof obj !== "object" || depth > 8) return;
    for (const key of Object.keys(obj)) {
        if (key.startsWith("$") || key.includes(".")) {
            delete obj[key];
            continue;
        }
        clean(obj[key], depth + 1);
    }
};
export const sanitizeBody = (req, res, next) => {
    clean(req.body);
    next();
};
export const trackLimiter = limiter(60 * 60 * 1000, 30, "Too many look-ups. Please try again in a while.");
