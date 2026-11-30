import mongoose from "mongoose";
import jwt from "jsonwebtoken";
import bcrypt from "bcryptjs";
import { randomUUID } from "node:crypto";

const userSchema = new mongoose.Schema(
    {
        username: { type: String, required: true, unique: true, trim: true, lowercase: true, minlength: 3, maxlength: 30, match: /^[a-z0-9_.-]+$/ },
        fullname: { type: String, required: true, trim: true, maxlength: 80 },
        email: { type: String, required: true, unique: true, trim: true, lowercase: true },
        password: { type: String, required: true, select: false },
        profilePicture: { type: String, default: "" },
        profilePicturePublicId: { type: String, default: "", select: false },

        // Roles: first verified account becomes admin; everyone else is staff and must be approved by an admin.
        role: { type: String, enum: ["admin", "staff"], default: "staff" },
        isApproved: { type: Boolean, default: false },
        isVerified: { type: Boolean, default: false },

        // OTP (the code itself is never stored, only an HMAC of it)
        otpHash: { type: String, select: false },
        otpExpiresAt: { type: Date, select: false },
        otpAttempts: { type: Number, default: 0, select: false },
        otpLastSentAt: { type: Date, select: false },
        otpSendCount: { type: Number, default: 0, select: false },
        otpSendWindowStart: { type: Date, select: false },

        // Brute-force protection: 5 wrong passwords lock the account for 15 minutes
        failedLogins: { type: Number, default: 0, select: false },
        lockUntil: { type: Date, select: false },

        refreshTokenHash: { type: String, select: false }
    },
    { timestamps: true }
);

// Mongoose 9: async hooks must NOT take/call `next`.
userSchema.pre("save", async function () {
    if (!this.isModified("password")) return;
    this.password = await bcrypt.hash(this.password, 12);
});

userSchema.methods.isPasswordCorrect = function (password) {
    return bcrypt.compare(password, this.password);
};

userSchema.methods.generateAccessToken = function () {
    return jwt.sign({ _id: this._id, role: this.role }, process.env.ACCESS_TOKEN_SECRET, {
        expiresIn: process.env.ACCESS_TOKEN_EXPIRY || "15m"
    });
};

userSchema.methods.generateRefreshToken = function (ms) {
    return jwt.sign({ _id: this._id }, process.env.REFRESH_TOKEN_SECRET, {
        expiresIn: ms ? Math.floor(ms / 1000) : "12h",
        jwtid: randomUUID() // unique per token, so rotating within the same second still yields a new token
    });
};

export default mongoose.models.User || mongoose.model("User", userSchema);
