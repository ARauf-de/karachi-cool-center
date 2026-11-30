import asyncHandler from "../utils/asyncHandler.js";
import ApiError from "../utils/ApiError.js";
import ApiResponse from "../utils/ApiResponse.js";
import ShopSettings from "../models/shopSettings.model.js";
import { uploadImage, deleteImage } from "../utils/cloudinary.js";
import { logActivity } from "../utils/activity.js";
import { PHONE_RE, EMAIL_RE, URL_RE } from "../utils/helpers.js";

// Always returns the one settings document, creating it (with defaults) on first use.
export const loadSettings = async (withPublicId = false) => {
    // Upsert and read are separate steps: the schema hides logoPublicId (select:false), and a
    // projection inside findOneAndUpdate is not supported by every Mongo-compatible server.
    await ShopSettings.updateOne({ key: "main" }, { $setOnInsert: { key: "main" } }, { upsert: true });
    return ShopSettings.findOne({ key: "main" }).select(withPublicId ? "+logoPublicId" : "-logoPublicId");
};

const TEXT = { shopName: 80, ownerName: 80, city: 60, currency: 10, billServicesLine: 300, billFooterNote: 300, tagline: 140, heroBadge: 100, heroLine1: 100, heroHighlight: 60, heroLine2: 100, heroSubtitle: 400, description: 1000, address: 300, businessHours: 300 };
const PHONES = ["primaryPhone", "secondaryPhone", "whatsappNumber", "whatsappNumber2"];
const URLS = ["facebookUrl", "instagramUrl", "googleMapsUrl"];

export const getSettings = asyncHandler(async (req, res) => {
    const settings = await loadSettings();
    // Never cached: after the owner saves, the very next page load must show the new values.
    res.set("Cache-Control", "no-cache, no-store, must-revalidate");
    res.status(200).json(new ApiResponse(200, settings, "Shop settings fetched"));
});

// PUT /settings  (multipart/form-data so the logo can be sent in the same request; field name: "logo")
export const updateSettings = asyncHandler(async (req, res) => {
    const b = req.body || {};
    const update = {};

    for (const [key, max] of Object.entries(TEXT)) {
        if (typeof b[key] !== "string") continue;
        const v = b[key].trim();
        if (v.length > max) throw new ApiError(400, `${key} must be at most ${max} characters`);
        if (key === "shopName" && !v) throw new ApiError(400, "Shop name cannot be empty");
        update[key] = v;
    }
    if (b.billPaper !== undefined) {
        if (!["a5", "a4", "a5-landscape", "half-letter"].includes(b.billPaper)) throw new ApiError(400, "Invalid bill paper size");
        update.billPaper = b.billPaper;
    }
    for (const key of PHONES) {
        if (typeof b[key] !== "string") continue;
        const v = b[key].trim();
        if (v && !PHONE_RE.test(v)) throw new ApiError(400, `Enter a valid number for ${key}`);
        update[key] = v;
    }
    for (const key of ["email", "notifyEmail"]) {
        if (typeof b[key] !== "string") continue;
        const v = b[key].trim().toLowerCase();
        if (v && !EMAIL_RE.test(v)) throw new ApiError(400, `Enter a valid email address for ${key}`);
        update[key] = v;
    }
    if (b.experienceYears !== undefined && String(b.experienceYears).trim() !== "") {
        const n = Number(b.experienceYears);
        if (!Number.isInteger(n) || n < 0 || n > 100) throw new ApiError(400, "Years of experience must be a whole number between 0 and 100");
        update.experienceYears = n;
    }
    if (b.nextBillNo !== undefined && String(b.nextBillNo).trim() !== "") {
        const n = Number(b.nextBillNo);
        if (!Number.isInteger(n) || n < 1 || n > 99_999_999) throw new ApiError(400, "Next bill number must be a whole number, 1 or more");
        update.nextBillNo = n;
    }
    for (const key of URLS) {
        if (typeof b[key] !== "string") continue;
        const v = b[key].trim();
        if (v && !URL_RE.test(v)) throw new ApiError(400, `${key} must start with http:// or https://`);
        update[key] = v;
    }

    let oldLogoId = "";
    if (req.file) {
        const current = await loadSettings(true);
        oldLogoId = current.logoPublicId;
        const { url, publicId } = await uploadImage(req.file.buffer, "repair-shop/logo");
        update.logoUrl = url;
        update.logoPublicId = publicId;
    } else if (b.removeLogo === "true" || b.removeLogo === true) {
        const current = await loadSettings(true);
        oldLogoId = current.logoPublicId;
        update.logoUrl = "";
        update.logoPublicId = "";
    }

    if (!Object.keys(update).length) throw new ApiError(400, "Nothing to update");

    await loadSettings(); // ensure the document exists
    await ShopSettings.updateOne({ key: "main" }, { $set: update }, { runValidators: true });
    const saved = await loadSettings();
    logActivity(req, { action: "updated", entity: "settings", summary: `Shop settings changed (${Object.keys(update).join(", ").slice(0, 200)})` });
    if (oldLogoId) await deleteImage(oldLogoId); // clean up the replaced / removed logo
    res.status(200).json(new ApiResponse(200, saved, "Shop settings saved"));
});
