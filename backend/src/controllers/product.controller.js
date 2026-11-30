import asyncHandler from "../utils/asyncHandler.js";
import ApiError from "../utils/ApiError.js";
import ApiResponse from "../utils/ApiResponse.js";
import Product from "../models/product.model.js";
import { uploadImage, uploadVideo, deleteImage, signUpload } from "../utils/cloudinary.js";
import { logActivity } from "../utils/activity.js";
import { requireId, str, escapeRegex, parsePaging, pageResult, PHONE_RE } from "../utils/helpers.js";

// to-buy: offered to us, not bought yet | in-stock: we own it, for sale | sold | dropped: deal did not happen
const STATUSES = ["to-buy", "in-stock", "sold", "dropped"];
const TECH = ["inverter", "non-inverter", "na"];
const MAX_PHOTOS = 6;
const MAX_VIDEOS = 2;
const MAX_PHOTO_BYTES = 4 * 1024 * 1024;
const FOLDER = "repair-shop/products";
const TEXT = { productType: 40, brand: 60, model: 60, capacity: 30, condition: 40, notes: 600, sellerName: 100, sellerPhone: 30, buyerName: 100, buyerPhone: 30 };

const money = (v, label) => {
    const n = Number(v);
    if (!Number.isFinite(n) || n < 0 || n > 100_000_000) throw new ApiError(400, `${label} must be a number, 0 or more`);
    return Math.round(n * 100) / 100;
};
const asBool = (v) => v === true || v === "true" || v === "1" || v === "on";

// Multipart bodies arrive as strings; validate every field and ignore anything unknown.
const parse = (b) => {
    const out = {};
    for (const [k, max] of Object.entries(TEXT)) {
        if (typeof b[k] !== "string") continue;
        const v = b[k].trim();
        if (v.length > max) throw new ApiError(400, `${k} must be at most ${max} characters`);
        out[k] = v;
    }
    if (b.technology !== undefined) {
        if (!TECH.includes(b.technology)) throw new ApiError(400, "Technology must be inverter, non-inverter or na");
        out.technology = b.technology;
    }
    if (b.status !== undefined) {
        if (!STATUSES.includes(b.status)) throw new ApiError(400, `Status must be one of: ${STATUSES.join(", ")}`);
        out.status = b.status;
    }
    for (const [k, label] of [["askingPrice", "Asking price"], ["soldPrice", "Sold price"], ["buyPrice", "Buy price"]]) {
        if (b[k] === undefined) continue;
        out[k] = b[k] === "" || b[k] === null ? null : money(b[k], label);
    }
    for (const k of ["soldDate", "buyDate"]) {
        if (b[k] === undefined) continue;
        if (b[k] === "" || b[k] === null) { out[k] = null; continue; }
        const d = new Date(b[k]);
        if (isNaN(d)) throw new ApiError(400, `Invalid ${k}`);
        out[k] = d;
    }
    for (const k of ["showOnWebsite", "showPrice"]) if (b[k] !== undefined) out[k] = asBool(b[k]);
    return out;
};

const filesOf = (req) => ({ photos: req.files?.photos || [], videos: req.files?.videos || [] });
const savePhotos = (files) => {
    for (const f of files) if (f.size > MAX_PHOTO_BYTES) throw new ApiError(413, "Image is too large (max 4 MB)");
    return Promise.all(files.map((f) => uploadImage(f.buffer, FOLDER)));
};
const saveVideos = async (files) => { const out = []; for (const f of files) out.push(await uploadVideo(f.buffer, FOLDER)); return out; }; // one at a time: videos are big

// Videos the browser already uploaded straight to Cloudinary (see getUploadSignature). Only our own folder / cloud is accepted.
const directVideos = (raw) => {
    if (!raw) return [];
    let list;
    try { list = JSON.parse(raw); } catch { throw new ApiError(400, "videoUploads must be a JSON array"); }
    if (!Array.isArray(list) || list.length > MAX_VIDEOS) throw new ApiError(400, "Too many videos");
    const base = `https://res.cloudinary.com/${process.env.CLOUDINARY_CLOUD_NAME}/video/upload/`;
    return list.map((v) => {
        if (typeof v?.url !== "string" || typeof v?.publicId !== "string" || !v.url.startsWith(base) || !v.publicId.startsWith(`${FOLDER}/`) || v.publicId.includes("..")) throw new ApiError(400, "Invalid video upload");
        return { url: v.url, publicId: v.publicId };
    });
};

// GET /products/upload-signature -> everything the browser needs to upload a video directly to Cloudinary
export const getUploadSignature = asyncHandler(async (req, res) => {
    const sig = signUpload(FOLDER);
    if (!sig) throw new ApiError(503, "Cloudinary is not configured");
    res.status(200).json(new ApiResponse(200, sig, "Upload signature"));
});

export const createProduct = asyncHandler(async (req, res) => {
    const data = parse(req.body || {});
    if (!data.productType) throw new ApiError(400, "Select the product type");
    if (!data.brand) throw new ApiError(400, "Brand is required");
    if (data.status === "sold") { data.soldDate = data.soldDate || new Date(); }
    const { photos: pf, videos: vf } = filesOf(req);
    const direct = directVideos(req.body?.videoUploads);
    if (pf.length > MAX_PHOTOS) throw new ApiError(400, `A product can have at most ${MAX_PHOTOS} photos`);
    if (vf.length + direct.length > MAX_VIDEOS) throw new ApiError(400, `A product can have at most ${MAX_VIDEOS} videos`);
    const photos = await savePhotos(pf);
    const videos = [...direct, ...(await saveVideos(vf))];
    const product = await Product.create({ ...data, photos, videos, createdBy: req.user?._id });
    logActivity(req, { action: "created", entity: "product", entityId: product._id, summary: `Product added: ${product.brand} ${product.model || ""} (${product.status})` });
    res.status(201).json(new ApiResponse(201, product, "Product saved"));
});

// GET /products?status=&type=&q=&page=&limit=   -> items + per-status counts for the tabs
export const getProducts = asyncHandler(async (req, res) => {
    const paging = parsePaging(req.query, 18, 100);
    const filter = {};
    const status = str(req.query.status);
    if (status) {
        if (!STATUSES.includes(status)) throw new ApiError(400, "Invalid status filter");
        filter.status = status;
    }
    if (str(req.query.type)) filter.productType = str(req.query.type);
    const q = str(req.query.q);
    if (q) {
        const rx = { $regex: escapeRegex(q), $options: "i" };
        filter.$or = [{ brand: rx }, { model: rx }, { productType: rx }, { notes: rx }];
    }
    const [items, total, byStatus] = await Promise.all([
        Product.find(filter).sort({ createdAt: -1 }).skip(paging.skip).limit(paging.limit),
        Product.countDocuments(filter),
        Product.aggregate([{ $group: { _id: "$status", count: { $sum: 1 }, asking: { $sum: { $ifNull: ["$askingPrice", 0] } }, bought: { $sum: { $ifNull: ["$buyPrice", 0] } }, sold: { $sum: { $ifNull: ["$soldPrice", 0] } },
            soldCost: { $sum: { $cond: [{ $and: [{ $eq: ["$status", "sold"] }, { $ne: ["$soldPrice", null] }, { $ne: ["$buyPrice", null] }] }, "$buyPrice", 0] } },
            soldRev: { $sum: { $cond: [{ $and: [{ $eq: ["$status", "sold"] }, { $ne: ["$soldPrice", null] }, { $ne: ["$buyPrice", null] }] }, "$soldPrice", 0] } } } }])
    ]);
    const counts = { "to-buy": 0, "in-stock": 0, sold: 0, dropped: 0 };
    const sum = { stockAsking: 0, stockInvested: 0, soldTotal: 0, profit: 0 };
    for (const r of byStatus) {
        if (r._id in counts) counts[r._id] = r.count;
        if (r._id === "in-stock") { sum.stockAsking = r.asking; sum.stockInvested = r.bought; }
        if (r._id === "sold") { sum.soldTotal = r.sold; sum.profit = r.soldRev - r.soldCost; }
    }
    res.status(200).json(new ApiResponse(200, { ...pageResult(items, total, paging), counts, summary: sum }, "Products fetched"));
});

export const getProduct = asyncHandler(async (req, res) => {
    const p = await Product.findById(requireId(req.params.productId, "product ID"));
    if (!p) throw new ApiError(404, "Product not found");
    res.status(200).json(new ApiResponse(200, p, "Product fetched"));
});

// PATCH /products/:id   multipart: fields + new "photos" files + removePhotos = JSON array of publicIds
export const updateProduct = asyncHandler(async (req, res) => {
    const product = await Product.findById(requireId(req.params.productId, "product ID"));
    if (!product) throw new ApiError(404, "Product not found");
    const b = req.body || {};
    const data = parse(b);

    let remove = [];
    if (b.removePhotos) {
        try { remove = JSON.parse(b.removePhotos); } catch { throw new ApiError(400, "removePhotos must be a JSON array"); }
        if (!Array.isArray(remove)) throw new ApiError(400, "removePhotos must be a JSON array");
    }
    let removeV = [];
    if (b.removeVideos) {
        try { removeV = JSON.parse(b.removeVideos); } catch { throw new ApiError(400, "removeVideos must be a JSON array"); }
        if (!Array.isArray(removeV)) throw new ApiError(400, "removeVideos must be a JSON array");
    }
    const { photos: pf, videos: vf } = filesOf(req);
    const direct = directVideos(b.videoUploads);
    const keep = product.photos.filter((p) => !remove.includes(p.publicId));
    const keepV = (product.videos || []).filter((v) => !removeV.includes(v.publicId));
    if (keep.length + pf.length > MAX_PHOTOS) throw new ApiError(400, `A product can have at most ${MAX_PHOTOS} photos`);
    if (keepV.length + vf.length + direct.length > MAX_VIDEOS) throw new ApiError(400, `A product can have at most ${MAX_VIDEOS} videos`);

    if (data.productType === "") throw new ApiError(400, "Product type cannot be empty");
    if (data.brand === "") throw new ApiError(400, "Brand cannot be empty");
    const status = data.status || product.status;
    if (status === "sold" && !(data.soldDate || product.soldDate)) data.soldDate = new Date();

    const added = await savePhotos(pf);
    const addedV = [...direct, ...(await saveVideos(vf))];
    Object.assign(product, data);
    product.photos = [...keep, ...added];
    product.videos = [...keepV, ...addedV];
    await product.save();
    for (const id of remove) await deleteImage(id); // best effort, after the database is updated
    for (const id of removeV) await deleteImage(id, "video");
    logActivity(req, { action: "updated", entity: "product", entityId: product._id, summary: `Product updated: ${product.brand} ${product.model || ""} (${product.status}${product.status === "sold" && product.soldPrice != null ? `, sold for ${product.soldPrice}` : ""})` });
    res.status(200).json(new ApiResponse(200, product, "Product updated"));
});

export const deleteProduct = asyncHandler(async (req, res) => {
    const product = await Product.findById(requireId(req.params.productId, "product ID"));
    if (!product) throw new ApiError(404, "Product not found");
    const ids = product.photos.map((p) => p.publicId);
    const vids = (product.videos || []).map((v) => v.publicId);
    await product.deleteOne();
    logActivity(req, { action: "deleted", entity: "product", entityId: product._id, summary: `Product deleted: ${product.brand} ${product.model || ""}` });
    for (const id of ids) await deleteImage(id);
    for (const id of vids) await deleteImage(id, "video");
    res.status(200).json(new ApiResponse(200, {}, "Product deleted"));
});

// PUBLIC: only items for sale that the shop chose to show. Internal fields are never exposed.
export const getPublicProducts = asyncHandler(async (req, res) => {
    const items = await Product.find({ status: "in-stock", showOnWebsite: true })
        .select("productType brand model technology capacity condition notes photos videos askingPrice showPrice createdAt")
        .sort({ createdAt: -1 })
        .limit(60)
        .lean();
    const out = items.map(({ askingPrice, showPrice, ...p }) => ({ ...p, price: showPrice && askingPrice > 0 ? askingPrice : null }));
    res.set("Cache-Control", "public, max-age=30, s-maxage=30, stale-while-revalidate=120");
    res.status(200).json(new ApiResponse(200, out, "Products fetched"));
});
