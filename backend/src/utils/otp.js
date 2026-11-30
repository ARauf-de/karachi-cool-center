import crypto from "node:crypto";

export const OTP_TTL_MS = 10 * 60 * 1000;     // OTP valid for 10 minutes
export const OTP_MAX_ATTEMPTS = 5;            // wrong guesses before the code is burned
export const OTP_RESEND_COOLDOWN_MS = 60 * 1000;
export const OTP_MAX_SENDS_PER_HOUR = 5;

// Cryptographically secure 6-digit code (crypto.randomInt, not Math.random)
export const generateOtp = () => String(crypto.randomInt(0, 1_000_000)).padStart(6, "0");

const secret = () => {
    const s = process.env.OTP_SECRET || process.env.ACCESS_TOKEN_SECRET;
    if (!s) throw new Error("OTP_SECRET (or ACCESS_TOKEN_SECRET) is not set");
    return s;
};

// HMAC bound to the email, so a leaked hash cannot be brute-forced offline without the server secret
export const hashOtp = (email, otp) =>
    crypto.createHmac("sha256", secret()).update(`${String(email).toLowerCase()}:${otp}`).digest("hex");

export const otpMatches = (email, otp, storedHash) => {
    if (!storedHash || !/^\d{6}$/.test(String(otp))) return false;
    const a = Buffer.from(hashOtp(email, String(otp)), "hex");
    const b = Buffer.from(storedHash, "hex");
    return a.length === b.length && crypto.timingSafeEqual(a, b);
};

export const sha256 = (v) => crypto.createHash("sha256").update(v).digest("hex");
