import asyncHandler from "../utils/asyncHandler.js";
import ApiError from "../utils/ApiError.js";
import ApiResponse from "../utils/ApiResponse.js";
import Repair from "../models/repair.model.js";
import Customer from "../models/customer.model.js";
import { str } from "../utils/helpers.js";

const digits = (s) => String(s || "").replace(/\D/g, "");
const NOT_FOUND = "We could not find a repair with these details. Check the bill number and the last 4 digits of your phone number.";

// PUBLIC  POST /track  { billNo, phone }  -> the status of one repair.
// The customer must know BOTH the bill number and the last 4+ digits of the phone on the bill; the answer never says which one was wrong.
export const trackRepair = asyncHandler(async (req, res) => {
    const billNo = Number(str(String(req.body?.billNo ?? "")).replace(/\D/g, ""));
    const tail = digits(req.body?.phone);
    if (!Number.isInteger(billNo) || billNo < 1 || billNo > 1e9 || tail.length < 4 || tail.length > 15) throw new ApiError(400, "Enter your bill number and the last 4 digits of your phone number");

    const repair = await Repair.findOne({ billNo })
        .populate("customer", "customerPhone_no")
        .populate("appliance", "applianceName")
        .populate("appliances", "applianceName")
        .lean();
    const phone = digits(repair?.customer?.customerPhone_no);
    if (!repair || !phone || !phone.endsWith(tail)) throw new ApiError(404, NOT_FOUND);

    const total = repair.totalPayment || 0, paid = repair.amountPaid || 0;
    res.status(200).json(new ApiResponse(200, {
        billNo: repair.billNo,
        status: repair.status,
        repairDate: repair.repairDate,
        appliances: (repair.appliances?.length ? repair.appliances : [repair.appliance]).filter(Boolean).map((a) => a.applianceName),
        total, paid, balance: Math.max(0, total - paid),
        warrantyEndDate: repair.warrantyEndDate || null,
        updatedAt: repair.updatedAt
    }, "Repair found"));
});
