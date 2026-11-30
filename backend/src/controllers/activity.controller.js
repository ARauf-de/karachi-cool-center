import asyncHandler from "../utils/asyncHandler.js";
import ApiResponse from "../utils/ApiResponse.js";
import Activity from "../models/activity.model.js";
import { str, escapeRegex, parsePaging, pageResult } from "../utils/helpers.js";

// GET /activity?entity=&q=&page=&limit=   (admin)
export const getActivity = asyncHandler(async (req, res) => {
    const paging = parsePaging(req.query, 30, 100);
    const filter = {};
    if (str(req.query.entity)) filter.entity = str(req.query.entity);
    const q = str(req.query.q);
    if (q) filter.$or = [{ summary: { $regex: escapeRegex(q), $options: "i" } }, { userName: { $regex: escapeRegex(q), $options: "i" } }];
    const [items, total] = await Promise.all([
        Activity.find(filter).sort({ at: -1 }).skip(paging.skip).limit(paging.limit).lean(),
        Activity.countDocuments(filter)
    ]);
    res.status(200).json(new ApiResponse(200, pageResult(items, total, paging), "Activity fetched"));
});
