import mongoose from "mongoose";

// Remembers solved captchas so one picture cannot be reused. Rows delete themselves (TTL index).
const usedCaptchaSchema = new mongoose.Schema({
    nonce: { type: String, required: true, unique: true },
    expiresAt: { type: Date, required: true, index: { expires: 0 } }
});

export default mongoose.models.UsedCaptcha || mongoose.model("UsedCaptcha", usedCaptchaSchema);
