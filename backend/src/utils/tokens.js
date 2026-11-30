import User from "../models/user.model.js";
import ApiError from "./ApiError.js";
import { sha256 } from "./otp.js";

const isProd = () => process.env.NODE_ENV === "production";

// Cross-site cookies (frontend and API on different *.vercel.app domains) need SameSite=None; Secure.
// Recommended setup: frontend proxies /api to the backend (see frontend/vercel.json) so cookies are first-party.
export const cookieOptions = (maxAgeMs) => ({
    httpOnly: true,
    secure: isProd(),
    sameSite: isProd() ? "none" : "lax",
    path: "/",
    ...(maxAgeMs ? { maxAge: maxAgeMs } : {})
});

const FIFTEEN_MIN = 15 * 60 * 1000;
// A signed-in browser stays signed in for at most 24 hours (default 12h), whatever REFRESH_TOKEN_EXPIRY says.
const UNITS = { s: 1000, m: 60_000, h: 3_600_000, d: 86_400_000 };
const parseMs = (v, fallback) => { const m = /^(\d+)\s*([smhd])$/.exec(String(v || "").trim()); return m ? Number(m[1]) * UNITS[m[2]] : fallback; };
const REFRESH_MS = Math.min(parseMs(process.env.REFRESH_TOKEN_EXPIRY, 12 * 3_600_000), 24 * 3_600_000);

export const issueSession = async (user, res) => {
    if (!process.env.ACCESS_TOKEN_SECRET || !process.env.REFRESH_TOKEN_SECRET) {
        throw new ApiError(500, "Server auth configuration is incomplete");
    }
    // In production, refuse to sign sessions with a placeholder or short (guessable) secret.
    if (isProd()) {
        const weak = (v) => v.length < 32 || /^(change-me|replace)/i.test(v);
        if (weak(process.env.ACCESS_TOKEN_SECRET) || weak(process.env.REFRESH_TOKEN_SECRET)) {
            console.error("ACCESS_TOKEN_SECRET / REFRESH_TOKEN_SECRET are placeholders or shorter than 32 characters.");
            throw new ApiError(500, "Server auth configuration is insecure");
        }
    }
    const accessToken = user.generateAccessToken();
    const refreshToken = user.generateRefreshToken(REFRESH_MS);
    // Only a hash of the refresh token is stored; a DB leak cannot be replayed.
    await User.updateOne({ _id: user._id }, { $set: { refreshTokenHash: sha256(refreshToken) } });
    res.cookie("accessToken", accessToken, cookieOptions(FIFTEEN_MIN));
    res.cookie("refreshToken", refreshToken, cookieOptions(REFRESH_MS));
    return { accessToken, refreshToken };
};

export const clearSession = (res) => {
    res.clearCookie("accessToken", cookieOptions());
    res.clearCookie("refreshToken", cookieOptions());
};
