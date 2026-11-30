import asyncHandler from "../utils/asyncHandler.js";
import ApiError from "../utils/ApiError.js";
import ApiResponse from "../utils/ApiResponse.js";
import User from "../models/user.model.js";
import Customer from "../models/customer.model.js";
import Appliance from "../models/appliance.model.js";
import Repair from "../models/repair.model.js";
import Service from "../models/service.model.js";
import Product from "../models/product.model.js";
import Photo from "../models/photo.model.js";
import ServiceRequest from "../models/serviceRequest.model.js";
import ShopSettings from "../models/shopSettings.model.js";
import { deleteImage } from "../utils/cloudinary.js";
import { clearSession } from "../utils/tokens.js";
import { issueOtp, consumeOtp, OTP_SELECT } from "./auth.controller.js";
import { OTP_TTL_MS, OTP_RESEND_COOLDOWN_MS } from "../utils/otp.js";

const CONFIRM_TEXT = "NEW SYSTEM";

// GET /system/summary  -> how much data this system holds (shown before the owner decides anything)
export const getSummary = asyncHandler(async (req, res) => {
    const [customers, appliances, repairs, products, requests, services, users] = await Promise.all([
        Customer.countDocuments(), Appliance.countDocuments(), Repair.countDocuments(), Product.countDocuments(),
        ServiceRequest.countDocuments(), Service.countDocuments(), User.countDocuments()
    ]);
    res.status(200).json(new ApiResponse(200, { customers, appliances, repairs, products, requests, services, users }, "System summary"));
});

// GET /system/backup  -> everything as one JSON file (passwords, codes and tokens are never included)
export const downloadBackup = asyncHandler(async (req, res) => {
    const [customers, appliances, repairs, services, products, requests, settings, users] = await Promise.all([
        Customer.find().lean(), Appliance.find().lean(), Repair.find().lean(), Service.find().lean(), Product.find().lean(),
        ServiceRequest.find().lean(), ShopSettings.findOne({ key: "main" }).lean(), User.find().select("username fullname email role isApproved isVerified createdAt").lean()
    ]);
    const body = { app: "repair-shop", exportedAt: new Date().toISOString(), note: "Pictures stored in the database are not inside this file; Cloudinary pictures are linked by URL.", settings, users, customers, appliances, repairs, services, products, serviceRequests: requests };
    res.set("Content-Type", "application/json; charset=utf-8");
    res.set("Content-Disposition", `attachment; filename="shop-backup-${new Date().toISOString().slice(0, 10)}.json"`);
    res.status(200).send(JSON.stringify(body, null, 1));
});

// Step 1: POST /system/new-system/code  { password }  -> emails a one-time code to the admin
export const requestResetCode = asyncHandler(async (req, res) => {
    const password = typeof req.body?.password === "string" ? req.body.password : "";
    const me = await User.findById(req.user._id).select(OTP_SELECT);
    if (!password || !(await me.isPasswordCorrect(password))) throw new ApiError(401, "Your password is not correct");
    await issueOtp(me);
    res.status(200).json(new ApiResponse(200, { email: me.email, expiresInSeconds: OTP_TTL_MS / 1000, resendAfterSeconds: OTP_RESEND_COOLDOWN_MS / 1000 }, "A confirmation code was emailed to you."));
});

// Step 2: POST /system/new-system  { password, code, confirmText, accounts: "keep-me" | "remove-all", keepServices, shopName }
// Deletes all business data and turns the settings back into an empty template for the next owner.
export const createNewSystem = asyncHandler(async (req, res) => {
    const b = req.body || {};
    if (String(b.confirmText || "").trim() !== CONFIRM_TEXT) throw new ApiError(400, `Type ${CONFIRM_TEXT} to confirm`);
    const accounts = b.accounts === "remove-all" ? "remove-all" : "keep-me";
    const keepServices = b.keepServices === true;
    const shopName = typeof b.shopName === "string" ? b.shopName.trim().slice(0, 80) : "";

    const me = await User.findById(req.user._id).select(OTP_SELECT);
    if (!(await me.isPasswordCorrect(String(b.password || "")))) throw new ApiError(401, "Your password is not correct");
    await consumeOtp(me, b.code);

    // pictures kept on Cloudinary are removed too (best effort)
    const products = await Product.find().select("photos videos").lean();
    const logo = await ShopSettings.findOne({ key: "main" }).select("+logoPublicId").lean();
    const ids = products.flatMap((p) => [...(p.photos || []), ...(p.videos || [])].map((m) => m.publicId)).filter(Boolean);
    if (logo?.logoPublicId) ids.push(logo.logoPublicId);

    await Promise.all([
        Repair.deleteMany({}), Appliance.deleteMany({}), Customer.deleteMany({}), Product.deleteMany({}),
        Photo.deleteMany({}), ServiceRequest.deleteMany({}),
        ...(keepServices ? [] : [Service.deleteMany({})]),
        ShopSettings.deleteMany({})
    ]);
    // new empty settings (bill number starts again at 1); `freshSystem` stops the sample shop details coming back
    await ShopSettings.create({ key: "main", shopName: shopName || "My Shop", tagline: "", freshSystem: true });
    for (const id of ids) await deleteImage(id);

    if (accounts === "remove-all") {
        await User.deleteMany({});
        clearSession(res);
    } else {
        await User.deleteMany({ _id: { $ne: me._id } });
    }
    res.status(200).json(new ApiResponse(200, { signedOut: accounts === "remove-all" },
        accounts === "remove-all" ? "New system is ready. The first person to register becomes its admin." : "New system is ready. Only your admin account was kept."));
});
