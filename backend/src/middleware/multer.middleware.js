import multer from "multer";
import ApiError from "../utils/ApiError.js";

// Memory storage: nothing is written to disk (Vercel's filesystem is read-only/ephemeral).
// 4 MB, not 5 MB: Vercel serverless functions reject request bodies over ~4.5 MB.
const ALLOWED = new Set(["image/jpeg", "image/png", "image/webp"]);
const fileFilter = (req, file, cb) => {
    if (!ALLOWED.has(file.mimetype)) return cb(new ApiError(400, "Only JPG, PNG or WebP images are allowed"));
    cb(null, true);
};

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 4 * 1024 * 1024, files: 1 }, fileFilter });

// Product photos: up to 6 images in one request (the website shrinks each photo before sending, see compressImage).
export const uploadPhotos = multer({ storage: multer.memoryStorage(), limits: { fileSize: 4 * 1024 * 1024, files: 6 }, fileFilter }).array("photos", 6);

export default upload;

// Product pictures AND videos in one request. Pictures are shrunk by the website first (<= 4 MB); videos up to 14 MB can
// travel through this server (stored on Cloudinary, or in the database when Cloudinary is off). Bigger videos are uploaded by
// the browser straight to Cloudinary (see getUploadSignature), so they never touch this server.
const IMAGE_TYPES = ALLOWED;
const VIDEO_TYPES = new Set(["video/mp4", "video/webm", "video/quicktime"]);
export const uploadMedia = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 14 * 1024 * 1024, files: 8 },
    fileFilter: (req, file, cb) => {
        if (file.fieldname === "photos" && IMAGE_TYPES.has(file.mimetype)) return cb(null, true);
        if (file.fieldname === "videos" && VIDEO_TYPES.has(file.mimetype)) return cb(null, true);
        cb(new ApiError(400, file.fieldname === "videos" ? "Videos must be MP4, WebM or MOV" : "Only JPG, PNG or WebP images are allowed"));
    }
}).fields([{ name: "photos", maxCount: 6 }, { name: "videos", maxCount: 2 }]);
