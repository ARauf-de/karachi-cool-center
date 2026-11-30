import asyncHandler from "../utils/asyncHandler.js";
import ApiError from "../utils/ApiError.js";
import ApiResponse from "../utils/ApiResponse.js";
import ServiceRequest from "../models/serviceRequest.model.js";
import Customer from "../models/customer.model.js";
import Appliance from "../models/appliance.model.js";
import Repair from "../models/repair.model.js";
import { takeBillNo } from "../utils/billNo.js";
import { notifyNewRequest } from "../utils/notify.js";
import { requireId, str, parsePaging, pageResult, PHONE_RE } from "../utils/helpers.js";

const t = (v) => (typeof v === "string" ? v.trim() : "");

// PUBLIC: POST /service-requests
export const createServiceRequest = asyncHandler(async (req, res) => {
    const b = req.body || {};
    // Honeypot: real people never fill the hidden "website" field. Pretend success to bots.
    if (t(b.website)) return res.status(201).json(new ApiResponse(201, {}, "Request received"));

    const data = {
        name: t(b.name), phone: t(b.phone), address: t(b.address),
        applianceType: t(b.applianceType), company: t(b.company), model: t(b.model), problem: t(b.problem),
        homeService: b.homeService === true || b.homeService === "true"
    };
    if (!data.name || !data.phone || !data.applianceType || !data.problem)
        throw new ApiError(400, "Name, phone, appliance type and problem are required");
    if (!PHONE_RE.test(data.phone)) throw new ApiError(400, "Enter a valid phone number");
    if (data.applianceType.length > 200) throw new ApiError(400, "Too many appliances selected");

    const request = await ServiceRequest.create(data);
    await notifyNewRequest(request);
    res.status(201).json(new ApiResponse(201, { _id: request._id }, "Request received. We will contact you shortly."));
});

// ADMIN: GET /service-requests?status=&page=&limit=
export const getServiceRequests = asyncHandler(async (req, res) => {
    const paging = parsePaging(req.query, 20, 100);
    const filter = {};
    const status = str(req.query.status);
    if (status) {
        if (!["new", "contacted", "converted", "dismissed"].includes(status)) throw new ApiError(400, "Invalid status filter");
        filter.status = status;
    }
    const [items, total, grouped] = await Promise.all([
        ServiceRequest.find(filter).sort({ createdAt: -1 }).skip(paging.skip).limit(paging.limit).lean(),
        ServiceRequest.countDocuments(filter),
        ServiceRequest.aggregate([{ $group: { _id: "$status", count: { $sum: 1 } } }])
    ]);
    const counts = { new: 0, contacted: 0, converted: 0, dismissed: 0, all: 0 };
    for (const g of grouped) { if (g._id in counts) counts[g._id] = g.count; counts.all += g.count; }
    res.status(200).json(new ApiResponse(200, { ...pageResult(items, total, paging), counts }, "Service requests fetched"));
});

export const updateServiceRequestStatus = asyncHandler(async (req, res) => {
    const id = requireId(req.params.requestId, "request ID");
    const status = t(req.body?.status);
    if (!["new", "contacted", "dismissed"].includes(status)) throw new ApiError(400, "Status must be new, contacted or dismissed");
    const request = await ServiceRequest.findById(id);
    if (!request) throw new ApiError(404, "Request not found");
    if (request.status === "converted") throw new ApiError(409, "This request was already converted to a repair");
    request.status = status;
    await request.save();
    res.status(200).json(new ApiResponse(200, request, "Request updated"));
});

// Turns a public request into Customer (reused if same phone) + Appliance + pending Repair.
export const convertServiceRequest = asyncHandler(async (req, res) => {
    const id = requireId(req.params.requestId, "request ID");
    const request = await ServiceRequest.findById(id);
    if (!request) throw new ApiError(404, "Request not found");
    if (request.status === "converted") throw new ApiError(409, "This request was already converted");

    let customer = await Customer.findOne({ customerPhone_no: request.phone });
    if (!customer) {
        customer = await Customer.create({ customerName: request.name, customerPhone_no: request.phone, customerAddress: request.address });
    }
    // "Refrigerator + Split AC" -> one appliance record per item (brand / model go to the first one)
    const types = [...new Set(request.applianceType.split("+").map((x) => x.trim()).filter(Boolean))].slice(0, 8);
    const appliances = [];
    for (const [n, type] of types.entries()) {
        appliances.push(await Appliance.create({
            applianceName: type.slice(0, 40),
            applianceCompany: (n === 0 && request.company) || "Unknown",
            applianceModel: (n === 0 && request.model) || "Unknown",
            applianceType: type.slice(0, 40),
            owner: customer._id
        }));
    }
    const appliance = appliances[0];
    const repair = await Repair.create({
        customer: customer._id, appliance: appliance._id, appliances: appliances.map((a) => a._id), complaint: (request.homeService ? "[Home service] " : "") + request.problem,
        billNo: await takeBillNo(),
        serviceItems: [], services: [], totalPayment: 0, createdBy: req.user._id
    });
    request.status = "converted";
    request.convertedRepair = repair._id;
    await request.save();
    res.status(201).json(new ApiResponse(201, { repairId: repair._id, customerId: customer._id, applianceId: appliance._id }, "Converted to a repair"));
});

export const deleteServiceRequest = asyncHandler(async (req, res) => {
    const request = await ServiceRequest.findById(requireId(req.params.requestId, "request ID"));
    if (!request) throw new ApiError(404, "Request not found");
    await request.deleteOne();
    res.status(200).json(new ApiResponse(200, {}, "Request deleted"));
});
