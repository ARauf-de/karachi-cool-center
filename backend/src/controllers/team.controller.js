import asyncHandler from "../utils/asyncHandler.js";
import ApiError from "../utils/ApiError.js";
import ApiResponse from "../utils/ApiResponse.js";
import User from "../models/user.model.js";
import { deleteImage } from "../utils/cloudinary.js";
import { requireId } from "../utils/helpers.js";
import { logActivity } from "../utils/activity.js";

export const listTeam = asyncHandler(async (req, res) => {
    const users = await User.find({ isVerified: true }).sort({ createdAt: -1 }).lean();
    res.status(200).json(new ApiResponse(200, users.map(({ password, refreshTokenHash, ...u }) => u), "Team fetched"));
});

// Approved staff (id + name only) for assigning jobs. Safe for every signed-in user.
export const listAssignable = asyncHandler(async (req, res) => {
    const users = await User.find({ isApproved: true, isVerified: true }).select("fullname username").sort({ fullname: 1 }).lean();
    res.status(200).json(new ApiResponse(200, users, "Staff fetched"));
});

export const updateTeamMember = asyncHandler(async (req, res) => {
    const id = requireId(req.params.userId, "user ID");
    if (String(id) === String(req.user._id)) throw new ApiError(400, "You cannot change your own role or approval");
    const user = await User.findById(id);
    if (!user) throw new ApiError(404, "User not found");

    const { isApproved, role } = req.body || {};
    if (isApproved === undefined && role === undefined) throw new ApiError(400, "Nothing to update");
    if (role !== undefined) {
        if (!["admin", "staff"].includes(role)) throw new ApiError(400, "Role must be admin or staff");
        user.role = role;
    }
    if (isApproved !== undefined) {
        user.isApproved = !!isApproved;
        if (!user.isApproved) user.refreshTokenHash = undefined; // revoke sessions
    }
    await user.save();
    logActivity(req, { action: "updated", entity: "team", entityId: user._id, summary: `${user.fullname || user.username}: ${role !== undefined ? `role -> ${user.role}` : ""}${role !== undefined && isApproved !== undefined ? ", " : ""}${isApproved !== undefined ? (user.isApproved ? "approved" : "approval removed") : ""}` });
    res.status(200).json(new ApiResponse(200, { _id: user._id, role: user.role, isApproved: user.isApproved }, "Team member updated"));
});

export const removeTeamMember = asyncHandler(async (req, res) => {
    const id = requireId(req.params.userId, "user ID");
    if (String(id) === String(req.user._id)) throw new ApiError(400, "You cannot delete your own account");
    const user = await User.findById(id).select("+profilePicturePublicId");
    if (!user) throw new ApiError(404, "User not found");
    await deleteImage(user.profilePicturePublicId);
    await user.deleteOne();
    logActivity(req, { action: "deleted", entity: "team", entityId: id, summary: `Team member removed: ${user.fullname || user.username}` });
    res.status(200).json(new ApiResponse(200, {}, "Team member removed"));
});
