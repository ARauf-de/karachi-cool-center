import mongoose from "mongoose";

// Fallback image store: when Cloudinary is not configured (or is down), photos are kept in MongoDB itself.
// Photos are shrunk by the website before upload (about 100-400 KB each), so this is safe for a shop-sized catalogue.
const photoSchema = new mongoose.Schema(
    {
        data: { type: Buffer, required: true },
        contentType: { type: String, required: true },
        folder: { type: String, default: "" }
    },
    { timestamps: true }
);

export default mongoose.models.Photo || mongoose.model("Photo", photoSchema);
