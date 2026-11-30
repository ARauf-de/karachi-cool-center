import jwt from "jsonwebtoken";
import asyncHandler from "../utils/asyncHandler.js";
import ApiError from "../utils/ApiError.js";
import ApiResponse from "../utils/ApiResponse.js";
import User from "../models/user.model.js";
import ShopSettings from "../models/shopSettings.model.js";
import { uploadImage, deleteImage } from "../utils/cloudinary.js";
import { sendOtpEmail } from "../utils/sendEmail.js";
import { EMAIL_RE } from "../utils/helpers.js";
import { issueSession, clearSession } from "../utils/tokens.js";
import { makeCaptcha, verifyCaptcha } from "../utils/captcha.js";
import bcrypt from "bcryptjs";
import {
    generateOtp, hashOtp, otpMatches, sha256,
    OTP_TTL_MS, OTP_MAX_ATTEMPTS, OTP_RESEND_COOLDOWN_MS, OTP_MAX_SENDS_PER_HOUR
} from "../utils/otp.js";

const s = (v) => (typeof v === "string" ? v.trim() : "");
const publicUser = (u) => ({
    _id: u._id, username: u.username, fullname: u.fullname, email: u.email,
    profilePicture: u.profilePicture, role: u.role, isApproved: u.isApproved, isVerified: u.isVerified,
    createdAt: u.createdAt
});

// At least 8 characters with a letter and a number (max 72 because bcrypt ignores the rest).
const passwordProblem = (pw) => {
    if (pw.length < 8 || pw.length > 72) return "Password must be 8-72 characters";
    if (!/[A-Za-z]/.test(pw) || !/\d/.test(pw)) return "Password must contain at least one letter and one number";
    return "";
};

const MAX_FAILED = 5;
const LOCK_MS = 15 * 60 * 1000;
const DUMMY_HASH = bcrypt.hashSync("not-a-real-password", 12); // keeps timing equal for unknown accounts

// GET /auth/captcha -> { image, token }
export const getCaptcha = asyncHandler(async (req, res) => {
    res.set("Cache-Control", "no-store");
    res.status(200).json(new ApiResponse(200, makeCaptcha(), "Captcha"));
});

// ---------------------------------------------------------------------------
// OTP issuing: enforces cooldown + hourly cap, invalidates any previous code,
// stores only an HMAC hash, then emails the code.
// ---------------------------------------------------------------------------
export const issueOtp = async (user) => {
    const now = Date.now();

    if (user.otpLastSentAt && now - user.otpLastSentAt.getTime() < OTP_RESEND_COOLDOWN_MS) {
        const retryAfter = Math.ceil((OTP_RESEND_COOLDOWN_MS - (now - user.otpLastSentAt.getTime())) / 1000);
        throw new ApiError(429, `Please wait ${retryAfter}s before requesting another code`, [], { retryAfter });
    }

    const windowStart = user.otpSendWindowStart?.getTime() ?? 0;
    const windowExpired = now - windowStart > 60 * 60 * 1000;
    const sendCount = windowExpired ? 0 : user.otpSendCount || 0;
    if (sendCount >= OTP_MAX_SENDS_PER_HOUR) {
        throw new ApiError(429, "Too many codes requested. Please try again in an hour.");
    }

    const otp = generateOtp();
    user.otpHash = hashOtp(user.email, otp);      // replaces (invalidates) any previous code
    user.otpExpiresAt = new Date(now + OTP_TTL_MS);
    user.otpAttempts = 0;
    user.otpLastSentAt = new Date(now);
    user.otpSendCount = sendCount + 1;
    user.otpSendWindowStart = windowExpired ? new Date(now) : user.otpSendWindowStart;
    await user.save();

    const settings = await ShopSettings.findOne({ key: "main" }).lean();
    await sendOtpEmail({ to: user.email, name: user.fullname, otp, shopName: settings?.shopName });
};

export const OTP_SELECT = "+otpHash +otpExpiresAt +otpAttempts +otpLastSentAt +otpSendCount +otpSendWindowStart +password";

// ---------------------------------------------------------------------------
// REGISTER  ->  creates (or refreshes) an UNVERIFIED account and emails an OTP
// ---------------------------------------------------------------------------
export const registerUser = asyncHandler(async (req, res) => {
    const username = s(req.body?.username).toLowerCase();
    const fullname = s(req.body?.fullname);
    const email = s(req.body?.email).toLowerCase();
    const password = typeof req.body?.password === "string" ? req.body.password : "";

    await verifyCaptcha(req.body?.captchaToken, String(req.body?.captchaAnswer ?? ""));
    if (!username || !fullname || !email || !password) throw new ApiError(400, "All fields are required");
    if (!EMAIL_RE.test(email)) throw new ApiError(400, "Enter a valid email address");
    if (!/^[a-z0-9_.-]{3,30}$/.test(username)) throw new ApiError(400, "Username must be 3-30 characters: letters, numbers, . _ -");
    if (passwordProblem(password)) throw new ApiError(400, passwordProblem(password));

    const existing = await User.findOne({ $or: [{ email }, { username }] }).select(OTP_SELECT);

    let user;
    if (existing) {
        const sameEmailUnverified = existing.email === email && !existing.isVerified;
        if (!sameEmailUnverified) throw new ApiError(409, "User with this email or username already exists");
        // Unverified signup being retried: refresh details instead of locking the person out.
        existing.fullname = fullname;
        existing.username = username;
        existing.password = password;
        user = existing;
    } else {
        user = new User({ username, fullname, email, password });
    }

    await issueOtp(user);

    return res.status(201).json(
        new ApiResponse(201, { email: user.email, expiresInSeconds: OTP_TTL_MS / 1000, resendAfterSeconds: OTP_RESEND_COOLDOWN_MS / 1000 },
            "Account created. We sent a 6-digit code to your email.")
    );
});

// ---------------------------------------------------------------------------
// VERIFY OTP
// ---------------------------------------------------------------------------
export const verifyOtp = asyncHandler(async (req, res) => {
    const email = s(req.body?.email).toLowerCase();
    const otp = s(String(req.body?.otp ?? ""));
    if (!email || !/^\d{6}$/.test(otp)) throw new ApiError(400, "Enter the 6-digit code");

    const user = await User.findOne({ email }).select(OTP_SELECT);
    // Same message for "no such user" and "wrong code" so emails cannot be enumerated.
    const invalid = () => new ApiError(400, "Invalid or expired code");
    if (!user || user.isVerified || !user.otpHash) throw invalid();

    if (!user.otpExpiresAt || user.otpExpiresAt.getTime() < Date.now()) {
        user.otpHash = undefined; user.otpExpiresAt = undefined; await user.save();
        throw new ApiError(400, "This code has expired. Request a new one.");
    }
    if ((user.otpAttempts || 0) >= OTP_MAX_ATTEMPTS) {
        user.otpHash = undefined; user.otpExpiresAt = undefined; await user.save();
        throw new ApiError(429, "Too many wrong attempts. Request a new code.");
    }

    if (!otpMatches(user.email, otp, user.otpHash)) {
        user.otpAttempts = (user.otpAttempts || 0) + 1;
        const left = OTP_MAX_ATTEMPTS - user.otpAttempts;
        if (left <= 0) { user.otpHash = undefined; user.otpExpiresAt = undefined; }
        await user.save();
        throw new ApiError(400, left > 0 ? `Incorrect code. ${left} attempt${left === 1 ? "" : "s"} left.` : "Too many wrong attempts. Request a new code.");
    }

    // SUCCESS
    user.isVerified = true;
    user.otpHash = undefined; user.otpExpiresAt = undefined; user.otpAttempts = 0;

    // The first verified account becomes the shop admin. Later accounts are staff awaiting approval.
    const adminExists = await User.exists({ role: "admin", isVerified: true });
    if (!adminExists) { user.role = "admin"; user.isApproved = true; }
    await user.save();

    if (user.isApproved) {
        await issueSession(user, res);
        return res.status(200).json(new ApiResponse(200, { user: publicUser(user), pendingApproval: false }, "Email verified. Welcome!"));
    }
    return res.status(200).json(new ApiResponse(200, { user: publicUser(user), pendingApproval: true },
        "Email verified. An admin must approve your account before you can sign in."));
});

// ---------------------------------------------------------------------------
// RESEND OTP
// ---------------------------------------------------------------------------
export const resendOtp = asyncHandler(async (req, res) => {
    const email = s(req.body?.email).toLowerCase();
    if (!EMAIL_RE.test(email)) throw new ApiError(400, "Enter a valid email address");

    const user = await User.findOne({ email }).select(OTP_SELECT);
    // Don't reveal whether the account exists. A verified account only gets a new code while a sign-in code is pending.
    const loginPending = user && user.isVerified && user.isApproved && user.otpHash && user.otpExpiresAt && user.otpExpiresAt.getTime() > Date.now();
    if (user && (!user.isVerified || loginPending)) await issueOtp(user);

    return res.status(200).json(new ApiResponse(200, { resendAfterSeconds: OTP_RESEND_COOLDOWN_MS / 1000 },
        "If that account is awaiting verification, a new code has been sent."));
});

// ---------------------------------------------------------------------------
// LOGIN / LOGOUT / REFRESH / ME
// ---------------------------------------------------------------------------
export const loginUser = asyncHandler(async (req, res) => {
    const identifier = s(req.body?.identifier || req.body?.email || req.body?.username).toLowerCase();
    const password = typeof req.body?.password === "string" ? req.body.password : "";
    if (!identifier || !password) throw new ApiError(400, "Email/username and password are required");

    // 1) captcha first: a bot never gets as far as testing passwords
    await verifyCaptcha(req.body?.captchaToken, String(req.body?.captchaAnswer ?? ""));

    const user = await User.findOne({ $or: [{ email: identifier }, { username: identifier }] }).select("+password +failedLogins +lockUntil");
    if (user?.lockUntil && user.lockUntil.getTime() > Date.now()) {
        const mins = Math.ceil((user.lockUntil.getTime() - Date.now()) / 60000);
        throw new ApiError(429, `Too many wrong passwords. This account is locked for ${mins} more minute${mins === 1 ? "" : "s"}.`);
    }
    // Same error for unknown user and wrong password (and the same time taken).
    const ok = user ? await user.isPasswordCorrect(password) : (await bcrypt.compare(password, DUMMY_HASH), false);
    if (!ok) {
        if (user) {
            const failed = (user.failedLogins || 0) + 1;
            const lock = failed >= MAX_FAILED;
            await User.updateOne({ _id: user._id }, lock ? { $set: { failedLogins: 0, lockUntil: new Date(Date.now() + LOCK_MS) } } : { $set: { failedLogins: failed } });
            if (lock) throw new ApiError(429, "Too many wrong passwords. This account is locked for 15 minutes.");
        }
        throw new ApiError(401, "Invalid credentials");
    }
    if (user.failedLogins || user.lockUntil) await User.updateOne({ _id: user._id }, { $set: { failedLogins: 0 }, $unset: { lockUntil: 1 } });

    if (!user.isVerified) {
        throw new ApiError(403, "Please verify your email first", [], { needsVerification: true, email: user.email });
    }
    if (!user.isApproved) throw new ApiError(403, "Your account is waiting for admin approval");

    // Three-step sign-in (always on, no way to switch it off): captcha -> password -> 6-digit code emailed to the account.
    const full = await User.findById(user._id).select(OTP_SELECT);
    await issueOtp(full);
    return res.status(200).json(new ApiResponse(200, { otpRequired: true, email: full.email, expiresInSeconds: OTP_TTL_MS / 1000, resendAfterSeconds: OTP_RESEND_COOLDOWN_MS / 1000 },
        "Enter the 6-digit code we emailed you to finish signing in."));
});

// Checks (and burns) the emailed code of a user loaded with OTP_SELECT. Used for dangerous actions that need a fresh code.
export const consumeOtp = async (user, otp) => {
    if (!/^\d{6}$/.test(String(otp || ""))) throw new ApiError(400, "Enter the 6-digit code");
    if (!user.otpHash || !user.otpExpiresAt || user.otpExpiresAt.getTime() < Date.now()) throw new ApiError(400, "This code has expired. Request a new one.");
    if ((user.otpAttempts || 0) >= OTP_MAX_ATTEMPTS) {
        user.otpHash = undefined; user.otpExpiresAt = undefined; await user.save();
        throw new ApiError(429, "Too many wrong attempts. Request a new code.");
    }
    if (!otpMatches(user.email, String(otp), user.otpHash)) {
        user.otpAttempts = (user.otpAttempts || 0) + 1;
        if (user.otpAttempts >= OTP_MAX_ATTEMPTS) { user.otpHash = undefined; user.otpExpiresAt = undefined; }
        await user.save();
        throw new ApiError(400, "Incorrect code");
    }
    user.otpHash = undefined; user.otpExpiresAt = undefined; user.otpAttempts = 0;
    await user.save();
};

// Second step of sign-in: check the emailed code, then start the session.
export const verifyLoginOtp = asyncHandler(async (req, res) => {
    const email = s(req.body?.email).toLowerCase();
    const otp = s(String(req.body?.otp ?? ""));
    if (!email || !/^\d{6}$/.test(otp)) throw new ApiError(400, "Enter the 6-digit code");

    const user = await User.findOne({ email }).select(OTP_SELECT);
    const invalid = () => new ApiError(400, "Invalid or expired code");
    if (!user || !user.isVerified || !user.isApproved || !user.otpHash) throw invalid();

    if (!user.otpExpiresAt || user.otpExpiresAt.getTime() < Date.now()) {
        user.otpHash = undefined; user.otpExpiresAt = undefined; await user.save();
        throw new ApiError(400, "This code has expired. Sign in again to get a new one.");
    }
    if ((user.otpAttempts || 0) >= OTP_MAX_ATTEMPTS) {
        user.otpHash = undefined; user.otpExpiresAt = undefined; await user.save();
        throw new ApiError(429, "Too many wrong attempts. Sign in again to get a new code.");
    }
    if (!otpMatches(user.email, otp, user.otpHash)) {
        user.otpAttempts = (user.otpAttempts || 0) + 1;
        const left = OTP_MAX_ATTEMPTS - user.otpAttempts;
        if (left <= 0) { user.otpHash = undefined; user.otpExpiresAt = undefined; }
        await user.save();
        throw new ApiError(400, left > 0 ? `Incorrect code. ${left} attempt${left === 1 ? "" : "s"} left.` : "Too many wrong attempts. Sign in again to get a new code.");
    }

    user.otpHash = undefined; user.otpExpiresAt = undefined; user.otpAttempts = 0;
    await user.save();
    await issueSession(user, res);
    return res.status(200).json(new ApiResponse(200, { user: publicUser(user) }, "Logged in successfully"));
});

export const logoutUser = asyncHandler(async (req, res) => {
    // Works even if the access token already expired: identify the session from the refresh cookie.
    const token = req.cookies?.refreshToken;
    if (token) {
        try {
            const decoded = jwt.verify(token, process.env.REFRESH_TOKEN_SECRET);
            await User.updateOne({ _id: decoded._id }, { $unset: { refreshTokenHash: 1 } });
        } catch { /* already invalid - nothing to revoke */ }
    }
    clearSession(res);
    return res.status(200).json(new ApiResponse(200, {}, "Logged out"));
});

export const refreshAccessToken = asyncHandler(async (req, res) => {
    const token = req.cookies?.refreshToken || req.body?.refreshToken;
    if (!token) throw new ApiError(401, "Unauthorized request");

    let decoded;
    try { decoded = jwt.verify(token, process.env.REFRESH_TOKEN_SECRET); }
    catch { throw new ApiError(401, "Session expired, please sign in again"); }

    const user = await User.findById(decoded._id).select("+refreshTokenHash");
    if (!user || !user.isVerified || !user.isApproved || user.refreshTokenHash !== sha256(token)) {
        throw new ApiError(401, "Refresh token is invalid or already used");
    }
    await issueSession(user, res); // rotates the refresh token
    return res.status(200).json(new ApiResponse(200, { user: publicUser(user) }, "Session refreshed"));
});

export const getCurrentUser = asyncHandler(async (req, res) =>
    res.status(200).json(new ApiResponse(200, publicUser(req.user), "Current user fetched")));

// ---------------------------------------------------------------------------
// ACCOUNT
// ---------------------------------------------------------------------------
export const changePassword = asyncHandler(async (req, res) => {
    const { oldPassword, newPassword } = req.body || {};
    if (typeof oldPassword !== "string" || typeof newPassword !== "string") throw new ApiError(400, "Old and new password are required");
    if (passwordProblem(newPassword)) throw new ApiError(400, `New password: ${passwordProblem(newPassword).replace(/^Password /, "")}`);

    const user = await User.findById(req.user._id).select("+password");
    if (!(await user.isPasswordCorrect(oldPassword))) throw new ApiError(401, "Old password is incorrect");

    user.password = newPassword;
    await user.save();
    await User.updateOne({ _id: user._id }, { $unset: { refreshTokenHash: 1 } }); // sign out other sessions
    await issueSession(user, res);
    return res.status(200).json(new ApiResponse(200, {}, "Password changed successfully"));
});

export const updateAccountDetails = asyncHandler(async (req, res) => {
    const fullname = req.body?.fullname !== undefined ? s(req.body.fullname) : undefined;
    if (fullname === undefined || !fullname) throw new ApiError(400, "Full name is required");
    // Email/username are identity + OTP anchors, so they are intentionally not editable here.
    const user = await User.findByIdAndUpdate(req.user._id, { fullname }, { returnDocument: "after", runValidators: true });
    return res.status(200).json(new ApiResponse(200, publicUser(user), "Account updated"));
});

export const updateProfilePicture = asyncHandler(async (req, res) => {
    if (!req.file) throw new ApiError(400, "Profile picture is required");
    const user = await User.findById(req.user._id).select("+profilePicturePublicId");
    const { url, publicId } = await uploadImage(req.file.buffer, "repair-shop/profiles");
    const oldId = user.profilePicturePublicId;
    user.profilePicture = url;
    user.profilePicturePublicId = publicId;
    await user.save();
    await deleteImage(oldId); // clean up replaced asset
    return res.status(200).json(new ApiResponse(200, publicUser(user), "Profile picture updated"));
});
