import mongoose from "mongoose";
import ApiError from "./ApiError.js";

export const isId = (v) => typeof v === "string" && mongoose.Types.ObjectId.isValid(v) && /^[a-f\d]{24}$/i.test(v);

export const requireId = (v, label = "ID") => {
    if (!isId(String(v ?? ""))) throw new ApiError(400, `Invalid ${label}`);
    return String(v);
};

// Query values arrive as strings (or arrays/objects if someone sends ?a[$ne]=1). Always coerce.
export const str = (v) => (typeof v === "string" ? v.trim() : "");

export const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export const parsePaging = (query, defLimit = 20, maxLimit = 100) => {
    const page = Math.max(1, parseInt(str(query.page), 10) || 1);
    const limit = Math.min(maxLimit, Math.max(1, parseInt(str(query.limit), 10) || defLimit));
    return { page, limit, skip: (page - 1) * limit };
};

export const pageResult = (items, total, { page, limit }) => ({
    items,
    page,
    limit,
    total,
    pages: Math.max(1, Math.ceil(total / limit))
});

export const PHONE_RE = /^[0-9+\-\s()]{7,20}$/;
export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
export const URL_RE = /^https?:\/\/[^\s]+$/i;

export const addDays = (date, days) => {
    const d = new Date(date);
    d.setDate(d.getDate() + days);
    return d;
};

export const addMonths = (date, months) => {
    const d = new Date(date);
    d.setMonth(d.getMonth() + months);
    return d;
};
