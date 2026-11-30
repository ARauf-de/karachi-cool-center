import { v2 as cloudinary } from "cloudinary";
import ApiError from "./ApiError.js";
import Photo from "../models/photo.model.js";

const DB_PREFIX = "db:";

let configured = false;
// true when all three Cloudinary keys exist in .env
const isConfigured = () => {
    if (configured) return true;
    const { CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET } = process.env;
    if (!CLOUDINARY_CLOUD_NAME || !CLOUDINARY_API_KEY || !CLOUDINARY_API_SECRET) return false;
    cloudinary.config({ cloud_name: CLOUDINARY_CLOUD_NAME, api_key: CLOUDINARY_API_KEY, api_secret: CLOUDINARY_API_SECRET, secure: true });
    configured = true;
    return true;
};

// Works out the real image type from the first bytes (never trusts the file name).
const sniff = (b) => {
    if (b.length > 3 && b[0] === 0xff && b[1] === 0xd8) return "image/jpeg";
    if (b.length > 8 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return "image/png";
    if (b.length > 12 && b.toString("ascii", 0, 4) === "RIFF" && b.toString("ascii", 8, 12) === "WEBP") return "image/webp";
    return null;
};

const toCloudinary = (buffer, folder) =>
    new Promise((resolve, reject) => {
        const stream = cloudinary.uploader.upload_stream(
            { folder, resource_type: "image", transformation: [{ width: 1280, height: 1280, crop: "limit", quality: "auto" }] },
            (error, result) => {
                if (error || !result) return reject(new Error(error?.message || "Cloudinary returned no result"));
                resolve({ url: result.secure_url, publicId: result.public_id });
            }
        );
        stream.end(buffer);
    });

const toDatabase = async (buffer, folder) => {
    const contentType = sniff(buffer);
    if (!contentType) throw new ApiError(400, "That file is not a valid JPG, PNG or WebP image");
    const p = await Photo.create({ data: buffer, contentType, folder });
    return { url: `/api/photos/${p._id}`, publicId: `${DB_PREFIX}${p._id}` };
};

// Saves an in-memory image. Returns { url, publicId }.
// Cloudinary is used when configured; if it is missing or fails, the picture is stored in the database instead,
// so a photo upload never fails just because of the image service.
export const uploadImage = async (buffer, folder = "repair-shop") => {
    if (!buffer || !buffer.length) throw new ApiError(400, "No file provided");
    if (isConfigured()) {
        try {
            return await toCloudinary(buffer, folder);
        } catch (err) {
            console.error("Cloudinary upload failed, saving the photo in the database instead:", err.message);
        }
    }
    return toDatabase(buffer, folder);
};

const sniffVideo = (b) => {
    if (b.length > 12 && b.toString("ascii", 4, 8) === "ftyp") return b.toString("ascii", 8, 10) === "qt" ? "video/quicktime" : "video/mp4";
    if (b.length > 4 && b[0] === 0x1a && b[1] === 0x45 && b[2] === 0xdf && b[3] === 0xa3) return "video/webm";
    return null;
};
const DB_VIDEO_MAX = 12 * 1024 * 1024; // a MongoDB document holds 16 MB at most

// Saves a short video. Cloudinary when configured (any size it allows); otherwise the database, up to 12 MB.
export const uploadVideo = async (buffer, folder = "repair-shop/products") => {
    if (!buffer || !buffer.length) throw new ApiError(400, "No video provided");
    const contentType = sniffVideo(buffer);
    if (!contentType) throw new ApiError(400, "That file is not a valid MP4, WebM or MOV video");
    if (isConfigured()) {
        try {
            const r = await new Promise((resolve, reject) => {
                const stream = cloudinary.uploader.upload_stream({ folder, resource_type: "video" }, (error, result) => (error || !result ? reject(new Error(error?.message || "no result")) : resolve(result)));
                stream.end(buffer);
            });
            return { url: r.secure_url, publicId: r.public_id };
        } catch (err) {
            console.error("Cloudinary video upload failed:", err.message);
            if (buffer.length > DB_VIDEO_MAX) throw new ApiError(502, `Video upload failed: ${err.message}`);
        }
    }
    if (buffer.length > DB_VIDEO_MAX) throw new ApiError(400, "This video is too large. Without Cloudinary a video can be at most 12 MB.");
    const p = await Photo.create({ data: buffer, contentType, folder });
    return { url: `/api/photos/${p._id}`, publicId: `${DB_PREFIX}${p._id}` };
};

// Browser -> Cloudinary direct upload (no size limit from this server). null when Cloudinary is not configured.
export const signUpload = (folder = "repair-shop/products") => {
    if (!isConfigured()) return null;
    const timestamp = Math.round(Date.now() / 1000);
    const signature = cloudinary.utils.api_sign_request({ folder, timestamp }, process.env.CLOUDINARY_API_SECRET);
    return { cloudName: process.env.CLOUDINARY_CLOUD_NAME, apiKey: process.env.CLOUDINARY_API_KEY, timestamp, signature, folder };
};

// Best-effort cleanup: a failed delete must never break the main request.
export const deleteImage = async (publicId, resourceType = "image") => {
    if (!publicId) return;
    try {
        if (String(publicId).startsWith(DB_PREFIX)) {
            await Photo.deleteOne({ _id: String(publicId).slice(DB_PREFIX.length) });
            return;
        }
        if (!isConfigured()) return;
        await cloudinary.uploader.destroy(publicId, { resource_type: resourceType });
    } catch (err) {
        console.error("Image cleanup failed:", err.message);
    }
};
