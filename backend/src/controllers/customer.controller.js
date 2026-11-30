import asyncHandler from "../utils/asyncHandler.js";
import ApiError from "../utils/ApiError.js";
import ApiResponse from "../utils/ApiResponse.js";
import Customer from "../models/customer.model.js";
import Appliance from "../models/appliance.model.js";
import Repair from "../models/repair.model.js";
import { requireId, str, escapeRegex, parsePaging, pageResult, PHONE_RE } from "../utils/helpers.js";

const body = (req) => ({
    customerName: typeof req.body?.customerName === "string" ? req.body.customerName.trim() : undefined,
    customerPhone_no: typeof req.body?.customerPhone_no === "string" ? req.body.customerPhone_no.trim() : undefined,
    customerAddress: typeof req.body?.customerAddress === "string" ? req.body.customerAddress.trim() : undefined
});

export const createCustomer = asyncHandler(async (req, res) => {
    const { customerName, customerPhone_no, customerAddress } = body(req);
    if (!customerName || !customerPhone_no) throw new ApiError(400, "Customer name and phone number are required");
    if (!PHONE_RE.test(customerPhone_no)) throw new ApiError(400, "Enter a valid phone number");
    const customer = await Customer.create({ customerName, customerPhone_no, customerAddress: customerAddress || "" });
    res.status(201).json(new ApiResponse(201, customer, "Customer created successfully"));
});

// GET /customers?search=&page=&limit=   (search matches name, phone, address OR any of the customer's appliances)
// Each row also carries its appliances, repair count and the money still owed, so one page replaces the old Appliances page.
export const getAllCustomers = asyncHandler(async (req, res) => {
    const paging = parsePaging(req.query, 20, 200);
    const search = str(req.query.search);
    let filter = {};
    if (search) {
        const rx = { $regex: escapeRegex(search), $options: "i" };
        const ownerIds = await Appliance.find({ $or: [{ applianceName: rx }, { applianceCompany: rx }, { applianceModel: rx }, { applianceType: rx }] }).distinct("owner");
        filter = { $or: [{ customerName: rx }, { customerPhone_no: rx }, { customerAddress: rx }, { _id: { $in: ownerIds } }] };
    }
    const [items, total] = await Promise.all([
        Customer.find(filter).sort({ createdAt: -1 }).skip(paging.skip).limit(paging.limit).lean(),
        Customer.countDocuments(filter)
    ]);
    const ids = items.map((c) => c._id);
    const [appliances, repairs] = await Promise.all([
        Appliance.find({ owner: { $in: ids } }).sort({ createdAt: -1 }).lean(),
        Repair.find({ customer: { $in: ids }, status: { $ne: "cancelled" } }).select("customer totalPayment amountPaid").lean()
    ]);
    const applMap = new Map();
    for (const a of appliances) { const k = String(a.owner); (applMap.get(k) || applMap.set(k, []).get(k)).push(a); }
    const stat = new Map();
    for (const r of repairs) {
        const k = String(r.customer);
        const x = stat.get(k) || { repairCount: 0, outstanding: 0 };
        x.repairCount += 1;
        x.outstanding += Math.max(0, (r.totalPayment || 0) - (r.amountPaid || 0));
        stat.set(k, x);
    }
    const rows = items.map((c) => ({
        ...c,
        appliances: applMap.get(String(c._id)) || [],
        repairCount: stat.get(String(c._id))?.repairCount || 0,
        outstanding: Math.round((stat.get(String(c._id))?.outstanding || 0) * 100) / 100
    }));
    res.status(200).json(new ApiResponse(200, pageResult(rows, total, paging), "Customers fetched successfully"));
});

export const getCustomerById = asyncHandler(async (req, res) => {
    const id = requireId(req.params.customerId, "customer ID");
    const customer = await Customer.findById(id).lean();
    if (!customer) throw new ApiError(404, "Customer not found");
    const [appliances, repairList] = await Promise.all([
        Appliance.find({ owner: id }).sort({ createdAt: -1 }).lean(),
        Repair.find({ customer: id, status: { $ne: "cancelled" } }).select("totalPayment amountPaid").lean()
    ]);
    const repairCount = repairList.length;
    const outstanding = Math.round(repairList.reduce((s, r) => s + Math.max(0, (r.totalPayment || 0) - (r.amountPaid || 0)), 0) * 100) / 100;
    res.status(200).json(new ApiResponse(200, { ...customer, appliances, repairCount, outstanding }, "Customer fetched successfully"));
});

export const updateCustomer = asyncHandler(async (req, res) => {
    const id = requireId(req.params.customerId, "customer ID");
    const { customerName, customerPhone_no, customerAddress } = body(req);
    if (customerName === undefined && customerPhone_no === undefined && customerAddress === undefined)
        throw new ApiError(400, "Enter at least one field to update");

    const customer = await Customer.findById(id);
    if (!customer) throw new ApiError(404, "Customer not found");

    if (customerName !== undefined) {
        if (!customerName) throw new ApiError(400, "Customer name cannot be empty");
        customer.customerName = customerName;
    }
    if (customerPhone_no !== undefined) {
        if (!PHONE_RE.test(customerPhone_no)) throw new ApiError(400, "Enter a valid phone number");
        customer.customerPhone_no = customerPhone_no;
    }
    if (customerAddress !== undefined) customer.customerAddress = customerAddress; // can now be cleared
    await customer.save();
    res.status(200).json(new ApiResponse(200, customer, "Customer updated successfully"));
});

export const deleteCustomer = asyncHandler(async (req, res) => {
    const id = requireId(req.params.customerId, "customer ID");
    const customer = await Customer.findById(id);
    if (!customer) throw new ApiError(404, "Customer not found");

    // Repair history is business/accounting data: never orphan or silently destroy it.
    const repairs = await Repair.countDocuments({ customer: id });
    if (repairs > 0) throw new ApiError(409, `This customer has ${repairs} repair record(s) and cannot be deleted.`);

    await Appliance.deleteMany({ owner: id });
    await customer.deleteOne();
    res.status(200).json(new ApiResponse(200, {}, "Customer deleted successfully"));
});
