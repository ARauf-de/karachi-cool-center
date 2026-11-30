import mongoose from "mongoose";

// Public "Book a repair" submissions. Admin reviews them and can convert one into a real Repair.
const serviceRequestSchema = new mongoose.Schema(
    {
        name: { type: String, required: true, trim: true, maxlength: 100 },
        phone: { type: String, required: true, trim: true },
        address: { type: String, trim: true, default: "", maxlength: 300 },
        applianceType: { type: String, required: true, trim: true, maxlength: 200 }, // several items are joined with " + "
        company: { type: String, trim: true, default: "", maxlength: 60 },
        model: { type: String, trim: true, default: "", maxlength: 60 },
        homeService: { type: Boolean, default: false },
        problem: { type: String, required: true, trim: true, maxlength: 1000 },
        status: { type: String, enum: ["new", "contacted", "converted", "dismissed"], default: "new", index: true },
        convertedRepair: { type: mongoose.Schema.Types.ObjectId, ref: "Repair" }
    },
    { timestamps: true }
);

export default mongoose.models.ServiceRequest || mongoose.model("ServiceRequest", serviceRequestSchema);
