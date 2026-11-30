import asyncHandler from "../utils/asyncHandler.js";
import ApiError from "../utils/ApiError.js";
import ApiResponse from "../utils/ApiResponse.js";
import Expense from "../models/expense.model.js";
import { logActivity } from "../utils/activity.js";
import { requireId, str, escapeRegex, parsePaging, pageResult } from "../utils/helpers.js";

const parse = (b, partial = false) => {
    const out = {};
    if (!partial || b.title !== undefined) {
        const t = typeof b.title === "string" ? b.title.trim() : "";
        if (!t) throw new ApiError(400, "Enter what the money was spent on");
        if (t.length > 100) throw new ApiError(400, "Title is too long (max 100 characters)");
        out.title = t;
    }
    if (!partial || b.amount !== undefined) {
        const n = Number(b.amount);
        if (!Number.isFinite(n) || n <= 0 || n > 100_000_000) throw new ApiError(400, "Amount must be more than 0");
        out.amount = Math.round(n * 100) / 100;
    }
    if (b.category !== undefined) out.category = (typeof b.category === "string" ? b.category.trim() : "").slice(0, 40) || "Other";
    if (b.note !== undefined) out.note = (typeof b.note === "string" ? b.note.trim() : "").slice(0, 300);
    if (b.date !== undefined && b.date !== "") {
        const d = new Date(b.date);
        if (isNaN(d)) throw new ApiError(400, "Invalid date");
        out.date = d;
    }
    return out;
};

export const createExpense = asyncHandler(async (req, res) => {
    const e = await Expense.create({ ...parse(req.body || {}), createdBy: req.user?._id });
    logActivity(req, { action: "created", entity: "expense", entityId: e._id, summary: `Expense: ${e.title} (${e.amount})` });
    res.status(201).json(new ApiResponse(201, e, "Expense saved"));
});

// GET /expenses?from=&to=&category=&q=&page=&limit=   -> items + total of the filtered list + per-category totals
export const getExpenses = asyncHandler(async (req, res) => {
    const paging = parsePaging(req.query, 20, 100);
    const filter = {};
    const from = str(req.query.from), to = str(req.query.to);
    if (from || to) {
        filter.date = {};
        if (from) filter.date.$gte = new Date(from);
        if (to) filter.date.$lte = new Date(`${to}T23:59:59.999Z`);
        if ([filter.date.$gte, filter.date.$lte].some((d) => d && isNaN(d))) throw new ApiError(400, "Invalid date filter");
    }
    if (str(req.query.category)) filter.category = str(req.query.category);
    const q = str(req.query.q);
    if (q) filter.$or = [{ title: { $regex: escapeRegex(q), $options: "i" } }, { note: { $regex: escapeRegex(q), $options: "i" } }];

    const [items, total, sums] = await Promise.all([
        Expense.find(filter).sort({ date: -1, _id: -1 }).skip(paging.skip).limit(paging.limit).lean(),
        Expense.countDocuments(filter),
        Expense.aggregate([{ $match: filter }, { $group: { _id: "$category", amount: { $sum: "$amount" } } }])
    ]);
    const byCategory = sums.map((s) => ({ category: s._id, amount: s.amount })).sort((a, b) => b.amount - a.amount);
    res.status(200).json(new ApiResponse(200, { ...pageResult(items, total, paging), sum: byCategory.reduce((t, c) => t + c.amount, 0), byCategory }, "Expenses fetched"));
});

export const updateExpense = asyncHandler(async (req, res) => {
    const e = await Expense.findById(requireId(req.params.expenseId, "expense ID"));
    if (!e) throw new ApiError(404, "Expense not found");
    Object.assign(e, parse(req.body || {}, true));
    await e.save();
    logActivity(req, { action: "updated", entity: "expense", entityId: e._id, summary: `Expense edited: ${e.title} (${e.amount})` });
    res.status(200).json(new ApiResponse(200, e, "Expense updated"));
});

export const deleteExpense = asyncHandler(async (req, res) => {
    const e = await Expense.findById(requireId(req.params.expenseId, "expense ID"));
    if (!e) throw new ApiError(404, "Expense not found");
    await e.deleteOne();
    logActivity(req, { action: "deleted", entity: "expense", entityId: e._id, summary: `Expense deleted: ${e.title} (${e.amount})` });
    res.status(200).json(new ApiResponse(200, {}, "Expense deleted"));
});
