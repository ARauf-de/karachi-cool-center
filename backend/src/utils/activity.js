import Activity from "../models/activity.model.js";

// Fire-and-forget: writing the log must never slow down or break the real request.
export const logActivity = (req, { action, entity, entityId = "", summary = "" }) => {
    Activity.create({ user: req.user?._id, userName: req.user?.fullname || req.user?.username || "", action, entity, entityId: String(entityId || ""), summary: String(summary).slice(0, 300) })
        .catch((e) => console.error("Activity log failed:", e.message));
};
