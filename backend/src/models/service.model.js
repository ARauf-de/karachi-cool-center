import mongoose from "mongoose";

const serviceSchema = new mongoose.Schema(
    {
        serviceType: { type: String, required: true, index: true, trim: true, maxlength: 80 },
        servicePayment: { type: Number, required: true, min: 0 },
        // Optional extras so the public website can show a nice card; admin-editable.
        description: { type: String, trim: true, default: "", maxlength: 300 },
        isActive: { type: Boolean, default: true, index: true }
    },
    { timestamps: true }
);

export default mongoose.models.Service || mongoose.model("Service", serviceSchema);
