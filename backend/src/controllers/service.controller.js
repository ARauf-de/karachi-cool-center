import asyncHandler from "../utils/asyncHandler.js";
import ApiError from "../utils/ApiError.js";
import ApiResponse from "../utils/ApiResponse.js";
import Service from "../models/service.model.js";
import { requireId } from "../utils/helpers.js";

const parsePrice = (v) => {
    // The price is only a suggestion for bills (the real amount is typed per job), so it may be left blank = 0.
    if (v === undefined || v === null || v === "") return 0;
    const n = Number(v);
    if (!Number.isFinite(n) || n < 0) throw new ApiError(400, "Service payment must be a number, 0 or more");
    if (n > 10_000_000) throw new ApiError(400, "Service payment is too large");
    return Math.round(n * 100) / 100;
};

export const createService = asyncHandler(async (req, res) => {
    const serviceType = typeof req.body?.serviceType === "string" ? req.body.serviceType.trim() : "";
    if (!serviceType) throw new ApiError(400, "Service type is required");
    const service = await Service.create({
        serviceType,
        servicePayment: parsePrice(req.body?.servicePayment),
        description: typeof req.body?.description === "string" ? req.body.description.trim() : "",
        isActive: req.body?.isActive === undefined ? true : !!req.body.isActive
    });
    res.status(201).json(new ApiResponse(201, service, "Service created successfully"));
});

// PUBLIC: only active services (used by the website and the repair form picker)
export const getPublicServices = asyncHandler(async (req, res) => {
    const services = await Service.find({ isActive: true }).sort({ serviceType: 1 }).lean();
    res.status(200).json(new ApiResponse(200, services, "Services fetched successfully"));
});

// ADMIN/STAFF: every service including hidden ones
export const getAllServices = asyncHandler(async (req, res) => {
    const services = await Service.find().sort({ createdAt: -1 }).lean();
    res.status(200).json(new ApiResponse(200, services, "Services fetched successfully"));
});

export const getServiceById = asyncHandler(async (req, res) => {
    const service = await Service.findById(requireId(req.params.serviceId, "service ID")).lean();
    if (!service) throw new ApiError(404, "Service not found");
    res.status(200).json(new ApiResponse(200, service, "Service fetched successfully"));
});

export const updateService = asyncHandler(async (req, res) => {
    const service = await Service.findById(requireId(req.params.serviceId, "service ID"));
    if (!service) throw new ApiError(404, "Service not found");
    const b = req.body || {};
    if (b.serviceType === undefined && b.servicePayment === undefined && b.description === undefined && b.isActive === undefined)
        throw new ApiError(400, "Enter at least one field to update");

    if (b.serviceType !== undefined) {
        const t = typeof b.serviceType === "string" ? b.serviceType.trim() : "";
        if (!t) throw new ApiError(400, "Service type cannot be empty");
        service.serviceType = t;
    }
    if (b.servicePayment !== undefined) service.servicePayment = parsePrice(b.servicePayment); // 0 is now allowed
    if (b.description !== undefined) service.description = typeof b.description === "string" ? b.description.trim() : "";
    if (b.isActive !== undefined) service.isActive = !!b.isActive;
    await service.save(); // existing repairs keep their price snapshot, so this is safe
    res.status(200).json(new ApiResponse(200, service, "Service updated successfully"));
});

export const deleteService = asyncHandler(async (req, res) => {
    const service = await Service.findById(requireId(req.params.serviceId, "service ID"));
    if (!service) throw new ApiError(404, "Service not found");
    await service.deleteOne(); // repairs keep name + price in serviceItems
    res.status(200).json(new ApiResponse(200, {}, "Service deleted successfully"));
});
