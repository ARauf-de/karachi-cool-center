import mongoose from "mongoose";

// Who did what, and when (kept for 180 days). Shown to the admin on the Activity page.
const activitySchema = new mongoose.Schema(
    {
        user: { type: mongoose.Schema.Types.ObjectId, ref: "User", index: true },
        userName: { type: String, default: "" },
        action: { type: String, required: true, maxlength: 40 },   // created | updated | deleted | payment | status | stock ...
        entity: { type: String, required: true, maxlength: 30, index: true }, // repair | product | expense | part | settings | team
        entityId: { type: String, default: "" },
        summary: { type: String, default: "", maxlength: 300 },
        at: { type: Date, default: Date.now, index: true, expires: 60 * 60 * 24 * 180 }
    },
    { versionKey: false }
);

export default mongoose.models.Activity || mongoose.model("Activity", activitySchema);
