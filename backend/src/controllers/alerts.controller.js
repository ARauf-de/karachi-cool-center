import asyncHandler from "../utils/asyncHandler.js";
import ApiResponse from "../utils/ApiResponse.js";
import Repair from "../models/repair.model.js";
import ServiceRequest from "../models/serviceRequest.model.js";
import Part from "../models/part.model.js";

const r2 = (n) => Math.round((Number(n) || 0) * 100) / 100;

// GET /alerts  -> today's numbers and the things that need attention. Money fields are filled for admins only.
export const getAlerts = asyncHandler(async (req, res) => {
    const admin = req.user?.role === "admin";
    const now = new Date();
    const startToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const in14 = new Date(now.getTime() + 14 * 86400000);
    const threeDaysAgo = new Date(now.getTime() - 3 * 86400000);

    const [todayRepairs, newRequests, stuck, expiring, lowParts, payToday, dueRows] = await Promise.all([
        Repair.countDocuments({ repairDate: { $gte: startToday } }),
        ServiceRequest.countDocuments({ status: "new" }),
        Repair.find({ status: { $in: ["pending", "in-progress"] }, repairDate: { $lte: threeDaysAgo } })
            .select("billNo repairDate status customer").populate("customer", "customerName").sort({ repairDate: 1 }).limit(5).lean(),
        Repair.find({ status: "completed", warrantyEndDate: { $gte: now, $lte: in14 } })
            .select("billNo warrantyEndDate customer").populate("customer", "customerName customerPhone_no").sort({ warrantyEndDate: 1 }).limit(5).lean(),
        Part.find({ $expr: { $lte: ["$qty", "$minQty"] } }).select("name qty unit").sort({ qty: 1 }).limit(5).lean(),
        admin ? Repair.find({ "payments.date": { $gte: startToday } }).select("payments").lean() : [],
        admin ? Repair.aggregate([{ $match: { status: { $ne: "cancelled" }, $expr: { $gt: ["$totalPayment", "$amountPaid"] } } }, { $group: { _id: null, due: { $sum: { $subtract: ["$totalPayment", "$amountPaid"] } }, n: { $sum: 1 } } }]) : []
    ]);
    const lowCount = await Part.countDocuments({ $expr: { $lte: ["$qty", "$minQty"] } });
    let received = 0;
    for (const x of payToday) for (const p of x.payments || []) if (new Date(p.date) >= startToday) received += p.amount || 0;

    res.status(200).json(new ApiResponse(200, {
        today: { repairs: todayRepairs, ...(admin ? { received: r2(received) } : {}) },
        newRequests,
        dues: admin ? { total: r2(dueRows[0]?.due), count: dueRows[0]?.n || 0 } : null,
        stuck: stuck.map((x) => ({ _id: x._id, billNo: x.billNo, status: x.status, since: x.repairDate, customer: x.customer?.customerName || "" })),
        expiring: expiring.map((x) => ({ _id: x._id, billNo: x.billNo, ends: x.warrantyEndDate, customer: x.customer?.customerName || "", phone: x.customer?.customerPhone_no || "" })),
        lowParts: { count: lowCount, items: lowParts }
    }, "Alerts ready"));
});
