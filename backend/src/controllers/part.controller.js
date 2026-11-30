import asyncHandler from "../utils/asyncHandler.js";
import ApiError from "../utils/ApiError.js";
import ApiResponse from "../utils/ApiResponse.js";
import Part from "../models/part.model.js";
import { logActivity } from "../utils/activity.js";
import { requireId, str, escapeRegex, parsePaging, pageResult } from "../utils/helpers.js";

const num = (v, label, { int = false } = {}) => {
    const n = Number(v);
    if (!Number.isFinite(n) || n < 0 || n > 10_000_000) throw new ApiError(400, `${label} must be a number, 0 or more`);
    return int ? Math.round(n) : Math.round(n * 100) / 100;
};
const text = (v, label, max) => {
    const s = typeof v === "string" ? v.trim() : "";
    if (s.length > max) throw new ApiError(400, `${label} must be at most ${max} characters`);
    return s;
};

const parse = (b, partial) => {
    const out = {};
    if (!partial || b.name !== undefined) { out.name = text(b.name, "Name", 80); if (!out.name) throw new ApiError(400, "Part name is required"); }
    if (b.category !== undefined) out.category = text(b.category, "Category", 40) || "General";
    if (b.unit !== undefined) out.unit = text(b.unit, "Unit", 15) || "pcs";
    if (b.location !== undefined) out.location = text(b.location, "Location", 60);
    if (b.note !== undefined) out.note = text(b.note, "Note", 300);
    for (const [k, l] of [["cost", "Cost"], ["price", "Price"], ["minQty", "Low-stock level"]]) if (b[k] !== undefined && b[k] !== "") out[k] = num(b[k], l);
    return out;
};

export const createPart = asyncHandler(async (req, res) => {
    const data = parse(req.body || {}, false);
    const qty = req.body?.qty !== undefined && req.body.qty !== "" ? num(req.body.qty, "Quantity") : 0;
    const part = await Part.create({ ...data, qty, movements: qty ? [{ delta: qty, note: "Opening stock", by: req.user?.fullname || "" }] : [] });
    res.status(201).json(new ApiResponse(201, part, "Part saved"));
});

// GET /parts?q=&category=&low=true&page=&limit=   -> items + summary
export const getParts = asyncHandler(async (req, res) => {
    const paging = parsePaging(req.query, 20, 100);
    const filter = {};
    const q = str(req.query.q);
    if (q) filter.$or = [{ name: { $regex: escapeRegex(q), $options: "i" } }, { location: { $regex: escapeRegex(q), $options: "i" } }];
    if (str(req.query.category)) filter.category = str(req.query.category);
    if (str(req.query.low) === "true") filter.$expr = { $lte: ["$qty", "$minQty"] };
    const [items, total, agg, cats] = await Promise.all([
        Part.find(filter).select("-movements").sort({ name: 1 }).skip(paging.skip).limit(paging.limit),
        Part.countDocuments(filter),
        Part.aggregate([{ $group: { _id: null, items: { $sum: 1 }, value: { $sum: { $multiply: ["$qty", "$cost"] } }, low: { $sum: { $cond: [{ $lte: ["$qty", "$minQty"] }, 1, 0] } } } }]),
        Part.distinct("category")
    ]);
    const s = agg[0] || { items: 0, value: 0, low: 0 };
    res.status(200).json(new ApiResponse(200, { ...pageResult(items, total, paging), categories: cats.sort(), summary: { items: s.items, value: Math.round(s.value * 100) / 100, low: s.low } }, "Parts fetched"));
});

export const getPart = asyncHandler(async (req, res) => {
    const p = await Part.findById(requireId(req.params.partId, "part ID"));
    if (!p) throw new ApiError(404, "Part not found");
    const obj = p.toJSON(); obj.movements = [...obj.movements].reverse().slice(0, 30); // newest first
    res.status(200).json(new ApiResponse(200, obj, "Part fetched"));
});

export const updatePart = asyncHandler(async (req, res) => {
    const p = await Part.findById(requireId(req.params.partId, "part ID"));
    if (!p) throw new ApiError(404, "Part not found");
    Object.assign(p, parse(req.body || {}, true));
    await p.save();
    res.status(200).json(new ApiResponse(200, p, "Part updated"));
});

// POST /parts/:id/adjust  { delta: +10 | -2, note }   stock in (+) or used / lost (-)
export const adjustPart = asyncHandler(async (req, res) => {
    const delta = Number(req.body?.delta);
    if (!Number.isFinite(delta) || delta === 0 || Math.abs(delta) > 1_000_000) throw new ApiError(400, "Enter how many were added (+) or taken out (-)");
    const note = text(req.body?.note, "Note", 120);
    // atomic: never goes below 0 even if two people press at once
    const p = await Part.findOneAndUpdate(
        { _id: requireId(req.params.partId, "part ID"), ...(delta < 0 ? { qty: { $gte: -delta } } : {}) },
        { $inc: { qty: delta }, $push: { movements: { $each: [{ delta, note, by: req.user?.fullname || "" }], $slice: -200 } } },
        { new: true }
    ).select("-movements");
    if (!p) {
        if (!(await Part.exists({ _id: req.params.partId }))) throw new ApiError(404, "Part not found");
        throw new ApiError(400, "Not enough stock for that");
    }
    logActivity(req, { action: "stock", entity: "part", entityId: p._id, summary: `${p.name}: ${delta > 0 ? "+" : ""}${delta} ${p.unit}${note ? ` (${note})` : ""}, now ${p.qty}` });
    res.status(200).json(new ApiResponse(200, p, delta > 0 ? "Stock added" : "Stock taken out"));
});

export const deletePart = asyncHandler(async (req, res) => {
    const p = await Part.findById(requireId(req.params.partId, "part ID"));
    if (!p) throw new ApiError(404, "Part not found");
    await p.deleteOne();
    logActivity(req, { action: "deleted", entity: "part", entityId: p._id, summary: `Part deleted: ${p.name}` });
    res.status(200).json(new ApiResponse(200, {}, "Part deleted"));
});
