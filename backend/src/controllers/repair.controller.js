import asyncHandler from "../utils/asyncHandler.js";
import ApiError from "../utils/ApiError.js";
import ApiResponse from "../utils/ApiResponse.js";
import Repair from "../models/repair.model.js";
import Customer from "../models/customer.model.js";
import Appliance from "../models/appliance.model.js";
import Service from "../models/service.model.js";
import User from "../models/user.model.js";
import { logActivity } from "../utils/activity.js";
import { takeBillNo } from "../utils/billNo.js";
import { requireId, isId, str, escapeRegex, parsePaging, pageResult, addMonths, addDays, PHONE_RE } from "../utils/helpers.js";

const STATUSES = ["pending", "in-progress", "completed", "cancelled"];
const round2 = (n) => Math.round(n * 100) / 100;

const APPLIANCE_FIELDS = "applianceName applianceCompany applianceModel applianceType";
const populateRepair = (q) =>
    q
        .populate("customer", "customerName customerPhone_no customerAddress")
        .populate("appliance", APPLIANCE_FIELDS)
        .populate("appliances", APPLIANCE_FIELDS)
        .populate("assignedTo", "username fullname")
        .populate("originalRepair", "complaint repairDate completedAt status billNo warrantyMonths warrantyDays warrantyEndDate");

const money = (v, label) => {
    const n = Number(v);
    if (!Number.isFinite(n) || n < 0) throw new ApiError(400, `${label} must be a number, 0 or more`);
    if (n > 100_000_000) throw new ApiError(400, `${label} is too large`);
    return Math.round(n * 100) / 100;
};

// Old API (list of service ids): build lines from the service list. Kept so older clients keep working.
const buildSnapshot = async (serviceIds, existingItems = []) => {
    if (!Array.isArray(serviceIds)) throw new ApiError(400, "Services must be an array");
    const ids = [...new Set(serviceIds.map(String))];
    for (const id of ids) if (!isId(id)) throw new ApiError(400, "Invalid service ID");

    const kept = new Map(existingItems.map((i) => [String(i.service), i]));
    const missing = ids.filter((id) => !kept.has(id));
    const found = missing.length ? await Service.find({ _id: { $in: missing } }).lean() : [];
    if (found.length !== missing.length) throw new ApiError(404, "One or more selected services no longer exist");
    const fresh = new Map(found.map((s) => [String(s._id), { service: s._id, serviceType: s.serviceType, qty: 1, rate: s.servicePayment, price: s.servicePayment, warrantyCovered: true }]));

    const serviceItems = ids.map((id) => {
        const k = kept.get(id);
        return k ? { service: k.service, serviceType: k.serviceType, qty: k.qty ?? 1, rate: k.rate ?? k.price, price: k.price, warrantyCovered: k.warrantyCovered !== false } : fresh.get(id);
    });
    return { services: serviceItems.map((i) => i.service), serviceItems };
};

// Bill lines typed by the shop: [{ service?: id, serviceType, qty, rate, warrantyCovered }]  (legacy: { price } = qty 1)
const buildItems = (items, allowedAppliances = []) => {
    if (!Array.isArray(items)) throw new ApiError(400, "Items must be an array");
    const allowed = new Set(allowedAppliances.map(String));
    if (items.length > 40) throw new ApiError(400, "Too many items on one bill (max 40)");
    const serviceItems = items.map((it, n) => {
        const name = typeof it?.serviceType === "string" ? it.serviceType.trim() : "";
        if (!name) throw new ApiError(400, `Line ${n + 1}: enter the work / part name`);
        if (name.length > 80) throw new ApiError(400, `Line ${n + 1}: name is too long (max 80 characters)`);
        const qty = it.qty === undefined || it.qty === null || it.qty === "" ? 1 : Number(it.qty);
        if (!Number.isFinite(qty) || qty <= 0 || qty > 100000) throw new ApiError(400, `Line ${n + 1}: quantity must be more than 0`);
        const hasRate = it.rate !== undefined && it.rate !== null && it.rate !== "";
        const rate = money(hasRate ? it.rate : it.price === undefined || it.price === "" ? 0 : it.price, `Line ${n + 1} rate`);
        const out = { serviceType: name, qty: round2(qty), rate, price: round2(qty * rate), warrantyCovered: it.warrantyCovered !== false };
        if (it.service && isId(String(it.service))) out.service = String(it.service);
        if (it.appliance) {
            if (!isId(String(it.appliance)) || (allowed.size && !allowed.has(String(it.appliance)))) throw new ApiError(400, `Line ${n + 1}: that appliance is not part of this repair`);
            out.appliance = String(it.appliance);
        }
        return out;
    });
    return { services: serviceItems.map((i) => i.service).filter(Boolean), serviceItems };
};

// Accepts { appliances: [ids] } and/or { appliance: id } and returns { appliance (main), appliances (all, unique) },
// after checking that every appliance really belongs to this customer.
const resolveAppliances = async (b, customer, fallbackMain) => {
    const raw = [];
    if (Array.isArray(b.appliances)) raw.push(...b.appliances);
    if (b.appliance) raw.unshift(b.appliance);
    if (!raw.length && fallbackMain) raw.push(fallbackMain);
    const ids = [...new Set(raw.map((x) => String(x?._id ?? x)))];
    if (!ids.length) throw new ApiError(400, "Select at least one appliance");
    if (ids.length > 8) throw new ApiError(400, "Too many appliances on one job (max 8)");
    for (const id of ids) if (!isId(id)) throw new ApiError(400, "Invalid appliance ID");
    const docs = await Appliance.find({ _id: { $in: ids } }).select("owner").lean();
    if (docs.length !== ids.length) throw new ApiError(404, "Appliance not found");
    if (docs.some((d) => String(d.owner) !== String(customer))) throw new ApiError(400, "An appliance does not belong to this customer");
    return { appliance: ids[0], appliances: ids };
};

const parseWarranty = (b, current = {}) => {
    const out = {};
    if (b.warrantyMonths !== undefined) {
        const m = b.warrantyMonths === "" ? 0 : Number(b.warrantyMonths);
        if (!Number.isInteger(m) || m < 0 || m > 60) throw new ApiError(400, "Warranty months must be a whole number between 0 and 60");
        out.warrantyMonths = m;
    }
    if (b.warrantyDays !== undefined) {
        const d = b.warrantyDays === "" ? 0 : Number(b.warrantyDays);
        if (!Number.isInteger(d) || d < 0 || d > 3650) throw new ApiError(400, "Warranty days must be a whole number between 0 and 3650");
        out.warrantyDays = d;
    }
    if (b.warrantyTerms !== undefined) {
        const t = typeof b.warrantyTerms === "string" ? b.warrantyTerms.trim() : "";
        if (t.length > 800) throw new ApiError(400, "Warranty terms are too long (max 800 characters)");
        out.warrantyTerms = t;
    }
    return { ...current, ...out };
};

// A warranty claim is only ever set when an admin/staff member explicitly says so; we never auto-flag.
const validateClaim = async ({ originalRepairId, customer, appliance, reason, selfId }) => {
    if (!originalRepairId) throw new ApiError(400, "Select the original repair for this warranty claim");
    const original = await Repair.findById(requireId(String(originalRepairId), "original repair ID"));
    if (!original) throw new ApiError(404, "Original repair not found");
    if (selfId && String(original._id) === String(selfId)) throw new ApiError(400, "A repair cannot be its own original");
    if (String(original.customer) !== String(customer) || String(original.appliance) !== String(appliance))
        throw new ApiError(400, "The original repair belongs to a different customer or appliance");
    if (original.status !== "completed" || !original.warrantyEndDate)
        throw new ApiError(400, "The original repair has no active warranty (it must be completed with warranty set)");
    if (original.warrantyEndDate.getTime() < Date.now())
        throw new ApiError(400, `Warranty on the original repair expired on ${original.warrantyEndDate.toISOString().slice(0, 10)}`);
    if (!reason) throw new ApiError(400, "Enter the reason for the warranty claim");
    return original;
};

const applyStatus = (repair, status) => {
    repair.status = status;
    if (status === "completed") {
        repair.completedAt = repair.completedAt || new Date();
    } else {
        repair.completedAt = undefined;
    }
    const hasWarranty = (repair.warrantyMonths || 0) > 0 || (repair.warrantyDays || 0) > 0;
    repair.warrantyEndDate =
        status === "completed" && hasWarranty ? addDays(addMonths(repair.completedAt, repair.warrantyMonths || 0), repair.warrantyDays || 0) : undefined;
};

const parseDate = (v, label) => {
    const d = new Date(v);
    if (isNaN(d)) throw new ApiError(400, `Invalid ${label}`);
    return d;
};

// "" / null -> nobody; otherwise an approved staff member
const parseAssignee = async (v) => {
    if (v === "" || v === null) return null;
    const id = requireId(String(v), "technician ID");
    if (!(await User.exists({ _id: id, isApproved: true, isVerified: true }))) throw new ApiError(400, "That staff member was not found");
    return id;
};

const checkBalance = (repair) => {
    repair.recalc();
    if ((repair.amountPaid || 0) > (repair.totalPayment || 0) + 0.001)
        throw new ApiError(400, `Payments received (${repair.amountPaid}) are more than the bill total (${repair.totalPayment}).`);
};

// ---------------------------------------------------------------------------
// ---- quick create helpers (customer / appliance made inside the repair form) ----
const findOrCreateCustomer = async (c, created) => {
    const name = typeof c.customerName === "string" ? c.customerName.trim() : "";
    const phone = typeof c.customerPhone_no === "string" ? c.customerPhone_no.trim() : "";
    const address = typeof c.customerAddress === "string" ? c.customerAddress.trim().slice(0, 300) : "";
    if (!name || !phone) throw new ApiError(400, "Customer name and phone number are required");
    if (name.length > 100) throw new ApiError(400, "Customer name is too long");
    if (!PHONE_RE.test(phone)) throw new ApiError(400, "Enter a valid phone number");
    const existing = await Customer.findOne({ customerPhone_no: phone });
    if (existing) {
        if (address && !existing.customerAddress) { existing.customerAddress = address; await existing.save(); }
        return existing._id; // same phone number = same customer
    }
    const made = await Customer.create({ customerName: name, customerPhone_no: phone, customerAddress: address });
    created.customer = made._id;
    return made._id;
};

const createQuickAppliance = async (a, owner, created) => {
    const clean = (v, max) => (typeof v === "string" ? v.trim().slice(0, max) : "");
    const name = clean(a?.applianceName, 100);
    if (!name) throw new ApiError(400, "Enter the appliance name (e.g. Window AC, Refrigerator)");
    const made = await Appliance.create({
        applianceName: name,
        applianceCompany: clean(a.applianceCompany, 60) || "Unknown",
        applianceModel: clean(a.applianceModel, 60) || "Unknown",
        applianceType: clean(a.applianceType, 40) || name.slice(0, 40),
        owner
    });
    created.appliances.push(made._id);
    return made._id;
};

export const createRepair = asyncHandler(async (req, res) => {
    let b = req.body || {};
    const created = { customer: null, appliances: [] };
    try {
    // Quick mode: no need to create the customer / appliance first. They are made together with the repair.
    let customer;
    if (b.customer) customer = requireId(String(b.customer), "customer ID");
    else if (b.newCustomer && typeof b.newCustomer === "object") customer = await findOrCreateCustomer(b.newCustomer, created);
    else throw new ApiError(400, "Choose a customer, or enter the customer's name and phone");
    if (Array.isArray(b.newAppliances) && b.newAppliances.length) {
        if (b.newAppliances.length > 8) throw new ApiError(400, "Too many appliances on one job (max 8)");
        const ids = [], tmp = {};
        for (const a of b.newAppliances) {
            const id = await createQuickAppliance(a, customer, created);
            ids.push(id);
            if (a?.key) tmp[`tmp:${a.key}`] = String(id); // bill lines point to a new appliance by this temporary name
        }
        b = {
            ...b,
            appliances: [...(Array.isArray(b.appliances) ? b.appliances : []), ...ids],
            ...(Array.isArray(b.items) ? { items: b.items.map((i) => (i && tmp[i.appliance] ? { ...i, appliance: tmp[i.appliance] } : i)) } : {})
        };
    }
    const complaint = typeof b.complaint === "string" ? b.complaint.trim() : "";
    if (!complaint) throw new ApiError(400, "Complaint is required");

    const warranty = parseWarranty({ warrantyMonths: b.warrantyMonths ?? 0, warrantyDays: b.warrantyDays ?? 0, warrantyTerms: b.warrantyTerms ?? "" });

    if (!(await Customer.exists({ _id: customer }))) throw new ApiError(404, "Customer not found");
    const { appliance, appliances } = await resolveAppliances(b, customer);

    const snapshot = b.items !== undefined ? buildItems(b.items, appliances) : await buildSnapshot(b.services ?? [], []);
    const doc = { customer, appliance, appliances, complaint, ...warranty, ...snapshot, createdBy: req.user?._id };
    if (b.repairDate) doc.repairDate = parseDate(b.repairDate, "service date");

    if (b.isWarrantyClaim === true) {
        const reason = typeof b.warrantyClaimReason === "string" ? b.warrantyClaimReason.trim() : "";
        await validateClaim({ originalRepairId: b.originalRepair, customer, appliance, reason });
        Object.assign(doc, { isWarrantyClaim: true, claimFree: b.claimFree !== false, warrantyClaimReason: reason, originalRepair: b.originalRepair });
    }

    if (b.amountPaid !== undefined && b.amountPaid !== "" && Number(b.amountPaid) > 0)
        doc.payments = [{ amount: money(b.amountPaid, "Amount paid"), note: "Paid at booking" }];

    if (b.assignedTo !== undefined) doc.assignedTo = await parseAssignee(b.assignedTo);

    const repair = new Repair(doc);
    checkBalance(repair);
    repair.billNo = await takeBillNo(); // only after everything above is valid, so numbers are not wasted
    await repair.save();
    logActivity(req, { action: "created", entity: "repair", entityId: repair._id, summary: `New repair, bill #${repair.billNo} (total ${repair.totalPayment || 0})` });
    const populated = await populateRepair(Repair.findById(repair._id));
    res.status(201).json(new ApiResponse(201, populated, "Repair created successfully"));
    } catch (err) {
        // nothing half-made is left behind if the repair itself could not be saved
        for (const id of created.appliances) await Appliance.deleteOne({ _id: id }).catch(() => {});
        if (created.customer) await Customer.deleteOne({ _id: created.customer }).catch(() => {});
        throw err;
    }
});

// GET /repairs?status=&customer=&appliance=&claims=true&q=&from=&to=&page=&limit=
export const getAllRepairs = asyncHandler(async (req, res) => {
    const paging = parsePaging(req.query, 20, 100);
    const filter = {};

    const status = str(req.query.status);
    if (status) {
        if (!STATUSES.includes(status)) throw new ApiError(400, "Invalid status filter");
        filter.status = status;
    }
    if (str(req.query.customer)) filter.customer = requireId(str(req.query.customer), "customer ID");
    const and = [];
    const asg = str(req.query.assigned); // "me" | "none" | a user id
    if (asg === "me") and.push({ assignedTo: req.user._id });
    else if (asg === "none") and.push({ assignedTo: null });
    else if (asg) and.push({ assignedTo: requireId(asg, "technician ID") });
    if (str(req.query.appliance)) { const a = requireId(str(req.query.appliance), "appliance ID"); and.push({ $or: [{ appliance: a }, { appliances: a }] }); }
    if (str(req.query.claims) === "true") filter.isWarrantyClaim = true;
    if (str(req.query.unpaid) === "true") filter.$expr = { $gt: ["$totalPayment", "$amountPaid"] };

    const from = str(req.query.from), to = str(req.query.to);
    if (from || to) {
        filter.repairDate = {};
        if (from) filter.repairDate.$gte = new Date(from);
        if (to) filter.repairDate.$lte = new Date(`${to}T23:59:59.999Z`);
        if ([filter.repairDate.$gte, filter.repairDate.$lte].some((d) => d && isNaN(d))) throw new ApiError(400, "Invalid date filter");
    }

    const q = str(req.query.q);
    if (q) {
        const rx = { $regex: escapeRegex(q), $options: "i" };
        const customers = await Customer.find({ $or: [{ customerName: rx }, { customerPhone_no: rx }] }).select("_id").limit(200).lean();
        const or = [{ complaint: rx }, { customer: { $in: customers.map((c) => c._id) } }];
        if (/^\d{1,9}$/.test(q)) or.push({ billNo: Number(q) });
        and.push({ $or: or });
    }
    if (and.length) filter.$and = and;

    const [items, total] = await Promise.all([
        populateRepair(Repair.find(filter).sort({ repairDate: -1, _id: -1 }).skip(paging.skip).limit(paging.limit)),
        Repair.countDocuments(filter)
    ]);
    res.status(200).json(new ApiResponse(200, pageResult(items, total, paging), "Repairs fetched successfully"));
});

// GET /repairs/warranties?state=active|expiring|expired&days=14&page=&limit=
export const getWarranties = asyncHandler(async (req, res) => {
    const paging = parsePaging(req.query, 20, 100);
    const state = str(req.query.state) || "active";
    const days = Math.min(90, Math.max(1, parseInt(str(req.query.days), 10) || 14));
    const now = new Date();
    const filter = { status: "completed", warrantyEndDate: { $ne: null } };
    let sort = { warrantyEndDate: 1 };
    if (state === "active") filter.warrantyEndDate = { $gte: now };
    else if (state === "expiring") filter.warrantyEndDate = { $gte: now, $lte: addDays(now, days) };
    else if (state === "expired") { filter.warrantyEndDate = { $lt: now }; sort = { warrantyEndDate: -1 }; }
    else throw new ApiError(400, "state must be active, expiring or expired");
    const [items, total] = await Promise.all([
        populateRepair(Repair.find(filter).sort(sort).skip(paging.skip).limit(paging.limit)),
        Repair.countDocuments(filter)
    ]);
    res.status(200).json(new ApiResponse(200, pageResult(items, total, paging), "Warranties fetched"));
});

// GET /repairs/followups?months=6&page=&limit=
// Customers whose LAST job was finished at least `months` months ago and who have not come back since: time for a service call.
export const getFollowups = asyncHandler(async (req, res) => {
    const paging = parsePaging(req.query, 20, 100);
    const months = Math.min(36, Math.max(1, parseInt(str(req.query.months), 10) || 6));
    const cutoff = addMonths(new Date(), -months);
    const [agg] = await Repair.aggregate([
        { $match: { status: { $ne: "cancelled" } } },
        { $addFields: { doneOn: { $ifNull: ["$completedAt", "$repairDate"] } } },
        { $sort: { doneOn: -1 } },
        { $group: { _id: "$customer", last: { $first: "$$ROOT" } } },
        { $match: { "last.status": "completed", "last.doneOn": { $lte: cutoff } } },
        { $sort: { "last.doneOn": -1 } },
        { $facet: { items: [{ $skip: paging.skip }, { $limit: paging.limit }], total: [{ $count: "n" }] } }
    ]);
    const ids = agg.items.map((x) => x.last._id);
    const repairs = await populateRepair(Repair.find({ _id: { $in: ids } }));
    const byId = new Map(repairs.map((r) => [String(r._id), r]));
    const items = ids.map((id) => byId.get(String(id))).filter(Boolean);
    res.status(200).json(new ApiResponse(200, { ...pageResult(items, agg.total[0]?.n || 0, paging), months }, "Follow-ups fetched"));
});

export const getRepairById = asyncHandler(async (req, res) => {
    const id = requireId(req.params.repairId, "repair ID");
    const repair = await populateRepair(Repair.findById(id));
    if (!repair) throw new ApiError(404, "Repair not found");
    const claims = await Repair.find({ originalRepair: id }).select("complaint repairDate status warrantyClaimReason claimFree billNo").sort({ repairDate: -1 }).lean();
    res.status(200).json(new ApiResponse(200, { ...repair.toJSON(), claims }, "Repair details fetched successfully"));
});

// Repairs created before bill numbers existed get one the first time their bill is opened.
export const assignBillNo = asyncHandler(async (req, res) => {
    const id = requireId(req.params.repairId, "repair ID");
    const repair = await Repair.findById(id);
    if (!repair) throw new ApiError(404, "Repair not found");
    if (!repair.billNo) {
        repair.billNo = await takeBillNo();
        await repair.save();
    }
    const populated = await populateRepair(Repair.findById(id));
    res.status(200).json(new ApiResponse(200, populated, "Bill number ready"));
});

// Helps the admin spot a possible original repair. It only SUGGESTS; nothing is flagged automatically.
export const getWarrantyCandidates = asyncHandler(async (req, res) => {
    const appliance = requireId(str(req.query.appliance), "appliance ID");
    const items = await Repair.find({ $or: [{ appliance }, { appliances: appliance }], status: "completed", warrantyEndDate: { $gte: new Date() } })
        .select("complaint repairDate completedAt warrantyMonths warrantyDays warrantyEndDate totalPayment billNo")
        .sort({ completedAt: -1 })
        .lean();
    res.status(200).json(new ApiResponse(200, items, "Warranty candidates fetched"));
});

export const updateRepair = asyncHandler(async (req, res) => {
    const id = requireId(req.params.repairId, "repair ID");
    const b = req.body || {};
    const repair = await Repair.findById(id);
    if (!repair) throw new ApiError(404, "Repair not found");

    const keys = ["complaint", "status", "services", "items", "warrantyMonths", "warrantyDays", "warrantyTerms", "amountPaid", "addPayment", "removePayment",
        "isWarrantyClaim", "claimFree", "warrantyClaimReason", "originalRepair", "repairDate", "billNo", "billPartyName", "billNote", "appliance", "appliances", "assignedTo"];
    if (keys.every((k) => b[k] === undefined)) throw new ApiError(400, "Enter at least one field to update");

    if (b.complaint !== undefined) {
        const c = typeof b.complaint === "string" ? b.complaint.trim() : "";
        if (!c) throw new ApiError(400, "Complaint cannot be empty");
        repair.complaint = c;
    }
    if (b.repairDate !== undefined) repair.repairDate = parseDate(b.repairDate, "service date");
    if (b.assignedTo !== undefined) repair.assignedTo = await parseAssignee(b.assignedTo);

    if (b.billNo !== undefined) {
        const n = Number(b.billNo);
        if (!Number.isInteger(n) || n < 1 || n > 99_999_999) throw new ApiError(400, "Bill number must be a whole number, 1 or more");
        repair.billNo = n;
    }
    if (b.billPartyName !== undefined) {
        const v = typeof b.billPartyName === "string" ? b.billPartyName.trim() : "";
        if (v.length > 100) throw new ApiError(400, "Party name is too long (max 100 characters)");
        repair.billPartyName = v;
    }
    if (b.billNote !== undefined) {
        const v = typeof b.billNote === "string" ? b.billNote.trim() : "";
        if (v.length > 500) throw new ApiError(400, "Bill note is too long (max 500 characters)");
        repair.billNote = v;
    }

    const nextStatus = b.status !== undefined ? String(b.status) : repair.status;
    if (!STATUSES.includes(nextStatus)) throw new ApiError(400, `Status must be one of: ${STATUSES.join(", ")}`);

    // Appliances of this job (e.g. fridge + AC). The first one is the main appliance.
    if (b.appliances !== undefined || b.appliance !== undefined) {
        Object.assign(repair, await resolveAppliances(b, repair.customer, repair.appliance));
    }
    const jobAppliances = (repair.appliances?.length ? repair.appliances : [repair.appliance]).map(String);

    // Bill lines can be corrected at any time (rates are negotiated per customer). Totals are recomputed.
    if (b.items !== undefined) Object.assign(repair, buildItems(b.items, jobAppliances));
    else if (b.services !== undefined) Object.assign(repair, await buildSnapshot(b.services, repair.serviceItems));

    // A line must not point to an appliance that was taken off the job.
    for (const it of repair.serviceItems) if (it.appliance && !jobAppliances.includes(String(it.appliance))) it.appliance = undefined;

    const warrantyTouched = b.warrantyMonths !== undefined || b.warrantyDays !== undefined || b.warrantyTerms !== undefined;
    if (warrantyTouched) Object.assign(repair, parseWarranty(b));

    if (b.status !== undefined && nextStatus !== repair.status) applyStatus(repair, nextStatus);
    else if (repair.status === "completed" && warrantyTouched) applyStatus(repair, "completed"); // recompute end date

    // ---- payments log ----
    const ensureOpeningEntry = () => {
        // A repair from before the payment log existed: keep its old "amount paid" as the first entry.
        if (!repair.payments.length && (repair.amountPaid || 0) > 0)
            repair.payments.push({ amount: repair.amountPaid, date: repair.createdAt || new Date(), note: "Earlier payment" });
    };
    if (b.addPayment !== undefined) {
        const p = b.addPayment || {};
        const amount = money(p.amount, "Payment amount");
        if (amount <= 0) throw new ApiError(400, "Payment amount must be more than 0");
        const note = typeof p.note === "string" ? p.note.trim().slice(0, 120) : "";
        ensureOpeningEntry();
        repair.payments.push({ amount, date: p.date ? parseDate(p.date, "payment date") : new Date(), note });
    }
    if (b.removePayment !== undefined) {
        ensureOpeningEntry();
        const pid = String(b.removePayment);
        const sub = repair.payments.id(pid);
        if (!sub) throw new ApiError(404, "Payment not found");
        sub.deleteOne();
        if (!repair.payments.length) repair.amountPaid = 0;
    }
    if (b.amountPaid !== undefined && b.addPayment === undefined && b.removePayment === undefined) {
        // Legacy "set the paid total" call: replaces the log by a single entry.
        const amt = money(b.amountPaid, "Amount paid");
        repair.payments = amt > 0 ? [{ amount: amt, note: "Adjusted total" }] : [];
        repair.amountPaid = amt;
    }

    // ---- warranty-claim confirmation (always explicit) ----
    if (b.claimFree !== undefined) repair.claimFree = b.claimFree === true;
    if (b.isWarrantyClaim !== undefined || b.originalRepair !== undefined || b.warrantyClaimReason !== undefined) {
        const claim = b.isWarrantyClaim !== undefined ? b.isWarrantyClaim === true : repair.isWarrantyClaim;
        if (claim) {
            const reason = (typeof b.warrantyClaimReason === "string" ? b.warrantyClaimReason : repair.warrantyClaimReason || "").trim();
            const originalId = b.originalRepair ?? repair.originalRepair;
            await validateClaim({ originalRepairId: originalId, customer: repair.customer, appliance: repair.appliance, reason, selfId: repair._id });
            repair.isWarrantyClaim = true;
            repair.warrantyClaimReason = reason;
            repair.originalRepair = originalId;
        } else {
            repair.isWarrantyClaim = false;
            repair.warrantyClaimReason = undefined;
            repair.originalRepair = undefined;
        }
    }

    checkBalance(repair);
    await repair.save();
    {
        const bill = `bill #${repair.billNo || "-"}`;
        const bits = [];
        if (b.status !== undefined) bits.push(`status -> ${repair.status}`);
        if (b.addPayment) bits.push(`payment ${Number(b.addPayment.amount) || 0} received`);
        if (b.removePayment) bits.push("payment removed");
        if (b.assignedTo !== undefined) bits.push(b.assignedTo ? "technician assigned" : "technician removed");
        const other = ["complaint", "items", "services", "warrantyMonths", "warrantyDays", "warrantyTerms", "amountPaid", "isWarrantyClaim", "billNo", "billPartyName", "billNote", "appliance", "appliances", "repairDate"].some((k) => b[k] !== undefined);
        if (other) bits.push("details / bill edited");
        logActivity(req, { action: b.addPayment || b.removePayment ? "payment" : b.status !== undefined ? "status" : "updated", entity: "repair", entityId: id, summary: `${bill}: ${bits.join(", ") || "updated"}` });
    }
    const populated = await populateRepair(Repair.findById(id));
    res.status(200).json(new ApiResponse(200, populated, "Repair updated successfully"));
});

export const deleteRepair = asyncHandler(async (req, res) => {
    const id = requireId(req.params.repairId, "repair ID");
    const repair = await Repair.findById(id);
    if (!repair) throw new ApiError(404, "Repair not found");
    const claims = await Repair.countDocuments({ originalRepair: id });
    if (claims > 0) throw new ApiError(409, `${claims} warranty claim(s) reference this repair. Delete or unlink them first.`);
    await repair.deleteOne();
    logActivity(req, { action: "deleted", entity: "repair", entityId: id, summary: `Repair deleted (bill #${repair.billNo || "-"}, total ${repair.totalPayment || 0})` });
    res.status(200).json(new ApiResponse(200, {}, "Repair deleted successfully"));
});
