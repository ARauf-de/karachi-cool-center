import asyncHandler from "../utils/asyncHandler.js";
import ApiError from "../utils/ApiError.js";
import ApiResponse from "../utils/ApiResponse.js";
import Appliance from "../models/appliance.model.js";
import Customer from "../models/customer.model.js";
import Repair from "../models/repair.model.js";
import { requireId, str, escapeRegex, parsePaging, pageResult } from "../utils/helpers.js";

const FIELDS = ["applianceName", "applianceCompany", "applianceModel", "applianceType"];
const pick = (req) => Object.fromEntries(FIELDS.map((f) => [f, typeof req.body?.[f] === "string" ? req.body[f].trim() : undefined]));

// POST /appliances {owner,...}   or   POST /customers/:customerId/appliances
export const createAppliance = asyncHandler(async (req, res) => {
    const owner = requireId(String(req.params.customerId ?? req.body?.owner ?? ""), "customer ID");
    const data = pick(req);
    // Brand / model are often unknown for old appliances, so they may be left empty.
    if (!data.applianceName || !data.applianceType) throw new ApiError(400, "Appliance name and type are required");
    data.applianceCompany = data.applianceCompany || "Unknown";
    data.applianceModel = data.applianceModel || "Unknown";
    if (!(await Customer.exists({ _id: owner }))) throw new ApiError(404, "Customer not found");
    const appliance = await Appliance.create({ ...data, owner });
    res.status(201).json(new ApiResponse(201, appliance, "Appliance created successfully"));
});

// GET /appliances?owner=&type=&search=&page=&limit=
export const getAllAppliances = asyncHandler(async (req, res) => {
    const paging = parsePaging(req.query, 20, 200);
    const filter = {};
    if (str(req.query.owner)) filter.owner = requireId(str(req.query.owner), "customer ID");
    if (str(req.query.type)) filter.applianceType = { $regex: `^${escapeRegex(str(req.query.type))}$`, $options: "i" };
    const search = str(req.query.search);
    if (search) {
        const rx = { $regex: escapeRegex(search), $options: "i" };
        filter.$or = [{ applianceName: rx }, { applianceCompany: rx }, { applianceModel: rx }];
    }
    const [items, total] = await Promise.all([
        Appliance.find(filter).populate("owner", "customerName customerPhone_no").sort({ createdAt: -1 }).skip(paging.skip).limit(paging.limit).lean(),
        Appliance.countDocuments(filter)
    ]);
    res.status(200).json(new ApiResponse(200, pageResult(items, total, paging), "Appliances fetched successfully"));
});

export const getApplianceById = asyncHandler(async (req, res) => {
    const id = requireId(req.params.applianceId, "appliance ID");
    const appliance = await Appliance.findById(id).populate("owner", "customerName customerPhone_no customerAddress").lean();
    if (!appliance) throw new ApiError(404, "Appliance not found");
    res.status(200).json(new ApiResponse(200, appliance, "Appliance fetched successfully"));
});

export const updateAppliance = asyncHandler(async (req, res) => {
    const id = requireId(req.params.applianceId, "appliance ID");
    const data = pick(req);
    if (FIELDS.every((f) => data[f] === undefined)) throw new ApiError(400, "Enter at least one field to update");
    const appliance = await Appliance.findById(id);
    if (!appliance) throw new ApiError(404, "Appliance not found");
    for (const f of FIELDS) {
        if (data[f] === undefined) continue;
        if (!data[f]) {
            if (f === "applianceCompany" || f === "applianceModel") { appliance[f] = "Unknown"; continue; }
            throw new ApiError(400, `${f} cannot be empty`);
        }
        appliance[f] = data[f];
    }
    // Ownership is deliberately not changeable here: repairs reference (customer, appliance) pairs.
    await appliance.save();
    res.status(200).json(new ApiResponse(200, appliance, "Appliance updated successfully"));
});

export const deleteAppliance = asyncHandler(async (req, res) => {
    const id = requireId(req.params.applianceId, "appliance ID");
    const appliance = await Appliance.findById(id);
    if (!appliance) throw new ApiError(404, "Appliance not found");
    const repairs = await Repair.countDocuments({ $or: [{ appliance: id }, { appliances: id }] });
    if (repairs > 0) throw new ApiError(409, `This appliance has ${repairs} repair record(s) and cannot be deleted.`);
    await appliance.deleteOne();
    res.status(200).json(new ApiResponse(200, {}, "Appliance deleted successfully"));
});
