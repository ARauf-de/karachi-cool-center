import asyncHandler from "../utils/asyncHandler.js";
import ApiError from "../utils/ApiError.js";
import ApiResponse from "../utils/ApiResponse.js";
import Repair from "../models/repair.model.js";
import Expense from "../models/expense.model.js";
import Product from "../models/product.model.js";
import { str } from "../utils/helpers.js";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const r2 = (n) => Math.round((Number(n) || 0) * 100) / 100;
const ymd = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const monthKey = (d) => `${d.getFullYear()}-${d.getMonth()}`;

// GET /reports/summary?from=YYYY-MM-DD&to=YYYY-MM-DD   (default: this month)
// Income = payments actually received (by payment date). Profit = income + used-item sales - expenses.
export const getSummary = asyncHandler(async (req, res) => {
    const now = new Date();
    const fromStr = str(req.query.from) || ymd(new Date(now.getFullYear(), now.getMonth(), 1));
    const toStr = str(req.query.to) || ymd(now);
    const from = new Date(`${fromStr}T00:00:00.000`), to = new Date(`${toStr}T23:59:59.999`);
    if (isNaN(from) || isNaN(to)) throw new ApiError(400, "Invalid date range");
    if (from > to) throw new ApiError(400, "The start date is after the end date");
    if (to - from > 800 * 86400000) throw new ApiError(400, "Choose a range of at most about 2 years");

    // 12 calendar months ending with the month of `to` (for the chart)
    const seriesStart = new Date(to.getFullYear(), to.getMonth() - 11, 1);
    const series = [];
    for (let i = 11; i >= 0; i--) {
        const d = new Date(to.getFullYear(), to.getMonth() - i, 1);
        series.push({ key: monthKey(d), label: `${MONTHS[d.getMonth()]}${d.getMonth() === 0 || i === 11 ? ` ${String(d.getFullYear()).slice(2)}` : ""}`, income: 0, expenses: 0 });
    }
    const bucket = (d) => series.find((s) => s.key === monthKey(new Date(d)));

    const [payRepairs, legacy, billedRepairs, expRows, soldProducts, dueRepairs, boughtProducts] = await Promise.all([
        Repair.find({ "payments.date": { $gte: seriesStart, $lte: to } }).select("payments").lean(),
        // repairs from before the payment log existed: their paid amount counts on the service date
        Repair.find({ amountPaid: { $gt: 0 }, "payments.0": { $exists: false }, repairDate: { $gte: seriesStart, $lte: to } }).select("amountPaid repairDate").lean(),
        Repair.find({ repairDate: { $gte: from, $lte: to }, status: { $ne: "cancelled" } }).select("customer totalPayment status isWarrantyClaim claimFree").populate("customer", "customerName customerPhone_no").lean(),
        Expense.find({ date: { $gte: seriesStart, $lte: to } }).select("amount category date").lean(),
        Product.find({ status: "sold", soldDate: { $gte: from, $lte: to } }).select("soldPrice").lean(),
        Repair.find({ status: { $ne: "cancelled" }, $expr: { $gt: ["$totalPayment", "$amountPaid"] } })
            .select("customer appliance appliances billNo repairDate totalPayment amountPaid status")
            .populate("customer", "customerName customerPhone_no").populate("appliance", "applianceName").populate("appliances", "applianceName").lean(),
        Product.find({ status: { $in: ["in-stock", "sold"] }, buyDate: { $gte: from, $lte: to }, buyPrice: { $gt: 0 } }).select("buyPrice").lean()
    ]);

    let income = 0, incomeCount = 0;
    const addIncome = (amount, date) => {
        const d = new Date(date);
        const b = bucket(d); if (b) b.income += amount;
        if (d >= from && d <= to) { income += amount; incomeCount += 1; }
    };
    for (const r of payRepairs) for (const p of r.payments || []) addIncome(p.amount || 0, p.date);
    for (const r of legacy) addIncome(r.amountPaid || 0, r.repairDate);

    let expenses = 0;
    const catMap = new Map();
    for (const e of expRows) {
        const b = bucket(e.date); if (b) b.expenses += e.amount;
        const d = new Date(e.date);
        if (d >= from && d <= to) { expenses += e.amount; catMap.set(e.category, (catMap.get(e.category) || 0) + e.amount); }
    }
    const productSales = soldProducts.reduce((t, p) => t + (p.soldPrice || 0), 0);
    const productBought = boughtProducts.reduce((t, p) => t + (p.buyPrice || 0), 0); // cash spent buying used items

    let billed = 0, free = 0;
    const byStatus = { pending: 0, "in-progress": 0, completed: 0 };
    const cust = new Map();
    for (const r of billedRepairs) {
        billed += r.totalPayment || 0;
        if (r.isWarrantyClaim && r.claimFree !== false) free += 1;
        if (r.status in byStatus) byStatus[r.status] += 1;
        const id = String(r.customer?._id || "");
        if (id) { const c = cust.get(id) || { name: r.customer.customerName, phone: r.customer.customerPhone_no, billed: 0, jobs: 0 }; c.billed += r.totalPayment || 0; c.jobs += 1; cust.set(id, c); }
    }

    const dues = dueRepairs.map((r) => ({
        _id: r._id, billNo: r.billNo, repairDate: r.repairDate, status: r.status, total: r.totalPayment, paid: r.amountPaid, due: r2(r.totalPayment - r.amountPaid),
        customer: r.customer ? { name: r.customer.customerName, phone: r.customer.customerPhone_no } : null,
        appliances: (r.appliances?.length ? r.appliances : [r.appliance]).filter(Boolean).map((a) => a.applianceName).join(" + ")
    })).sort((a, b) => b.due - a.due);

    res.status(200).json(new ApiResponse(200, {
        range: { from: fromStr, to: toStr },
        income: r2(income), incomeCount, productSales: r2(productSales), productBought: r2(productBought), expenses: r2(expenses),
        profit: r2(income + productSales - expenses - productBought),
        billed: r2(billed), repairs: billedRepairs.length, byStatus, freeClaims: free,
        expensesByCategory: [...catMap.entries()].map(([category, amount]) => ({ category, amount: r2(amount) })).sort((a, b) => b.amount - a.amount),
        topCustomers: [...cust.values()].sort((a, b) => b.billed - a.billed).slice(0, 5).map((c) => ({ ...c, billed: r2(c.billed) })),
        series: series.map(({ key, ...s }) => ({ ...s, income: r2(s.income), expenses: r2(s.expenses) })),
        dues: { total: r2(dues.reduce((t, d) => t + d.due, 0)), count: dues.length, items: dues.slice(0, 60) }
    }, "Report ready"));
});
