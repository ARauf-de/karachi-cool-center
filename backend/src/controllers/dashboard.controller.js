import asyncHandler from "../utils/asyncHandler.js";
import ApiResponse from "../utils/ApiResponse.js";
import Customer from "../models/customer.model.js";
import Appliance from "../models/appliance.model.js";
import Repair from "../models/repair.model.js";
import Product from "../models/product.model.js";
import ServiceRequest from "../models/serviceRequest.model.js";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

// Uses only $match/$group/$sum so it also runs on MongoDB-compatible engines; month bucketing is done in JS.
export const getDashboard = asyncHandler(async (req, res) => {
    const now = new Date();
    const in14 = new Date(now.getTime() + 14 * 86400000);
    const ago30 = new Date(now.getTime() - 30 * 86400000);
    const sixMonthsAgo = new Date(now.getFullYear(), now.getMonth() - 5, 1);

    const [customers, appliances, repairs, newRequests, statusAgg, revenueAgg, collectedAgg, monthlyRows, recentRepairs, recentCustomers, claims, freeClaims, warrantyActive, warrantyExpiring, warrantyExpired, expiringList, expiredList, productAgg, newRequestList] = await Promise.all([
        Customer.countDocuments(),
        Appliance.countDocuments(),
        Repair.countDocuments(),
        ServiceRequest.countDocuments({ status: "new" }),
        Repair.aggregate([{ $group: { _id: "$status", count: { $sum: 1 } } }]),
        // Revenue = completed repairs only. Collected = cash actually received on those.
        // Two single-accumulator pipelines (portable across Mongo-compatible engines).
        Repair.aggregate([{ $match: { status: "completed" } }, { $group: { _id: null, total: { $sum: "$totalPayment" } } }]),
        Repair.aggregate([{ $match: { status: "completed" } }, { $group: { _id: null, total: { $sum: "$amountPaid" } } }]),
        Repair.find({ status: "completed", completedAt: { $gte: sixMonthsAgo } }).select("completedAt totalPayment").lean(),
        Repair.find().sort({ createdAt: -1 }).limit(6)
            .populate("customer", "customerName customerPhone_no")
            .populate("appliance", "applianceName applianceType").lean(),
        Customer.find().sort({ createdAt: -1 }).limit(6).lean(),
        Repair.countDocuments({ isWarrantyClaim: true }),
        Repair.countDocuments({ isWarrantyClaim: true, claimFree: { $ne: false } }),
        Repair.countDocuments({ warrantyEndDate: { $gte: now } }),
        Repair.countDocuments({ warrantyEndDate: { $gte: now, $lte: in14 } }),
        Repair.countDocuments({ warrantyEndDate: { $lt: now } }),
        Repair.find({ warrantyEndDate: { $gte: now, $lte: in14 } }).sort({ warrantyEndDate: 1 }).limit(8)
            .populate("customer", "customerName customerPhone_no").populate("appliance", "applianceName applianceCompany").select("customer appliance billNo warrantyEndDate").lean(),
        Repair.find({ warrantyEndDate: { $lt: now, $gte: ago30 } }).sort({ warrantyEndDate: -1 }).limit(8)
            .populate("customer", "customerName customerPhone_no").populate("appliance", "applianceName applianceCompany").select("customer appliance billNo warrantyEndDate").lean(),
        Product.aggregate([{ $group: { _id: "$status", count: { $sum: 1 } } }]),
        ServiceRequest.find({ status: "new" }).sort({ createdAt: -1 }).limit(5).lean()
    ]);
    const products = { "to-buy": 0, "in-stock": 0, sold: 0, dropped: 0 };
    for (const r of productAgg) if (r._id in products) products[r._id] = r.count;

    const byStatus = { pending: 0, "in-progress": 0, completed: 0, cancelled: 0 };
    for (const row of statusAgg) if (row._id in byStatus) byStatus[row._id] = row.count;

    const monthly = [];
    for (let i = 5; i >= 0; i--) {
        const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
        monthly.push({ key: `${d.getFullYear()}-${d.getMonth()}`, label: MONTHS[d.getMonth()], revenue: 0, repairs: 0 });
    }
    for (const r of monthlyRows) {
        const d = new Date(r.completedAt);
        const bucket = monthly.find((m) => m.key === `${d.getFullYear()}-${d.getMonth()}`);
        if (bucket) { bucket.revenue += r.totalPayment; bucket.repairs += 1; }
    }

    const revenue = revenueAgg[0]?.total || 0;
    const collected = collectedAgg[0]?.total || 0;

    res.status(200).json(new ApiResponse(200, {
        totals: { customers, appliances, repairs, newRequests, warrantyClaims: claims, freeClaims },
        warranty: { active: warrantyActive, expiring: warrantyExpiring, expired: warrantyExpired, expiringList, recentlyExpired: expiredList },
        products,
        newRequestList,
        byStatus,
        revenue: { total: revenue, collected, outstanding: Math.max(0, revenue - collected) },
        monthly: monthly.map(({ key, ...rest }) => rest),
        recentRepairs,
        recentCustomers
    }, "Dashboard fetched"));
});
