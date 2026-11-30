import mongoose, { Schema } from "mongoose";

const applianceSchema = new Schema(
    {
        applianceName: { type: String, required: true, trim: true, maxlength: 100 },
        applianceCompany: { type: String, required: true, trim: true, maxlength: 60 },
        owner: { type: Schema.Types.ObjectId, ref: "Customer", required: true, index: true },
        applianceModel: { type: String, required: true, trim: true, maxlength: 60 },
        applianceType: { type: String, required: true, trim: true, index: true, maxlength: 40 }
    },
    { timestamps: true }
);

export default mongoose.models.Appliance || mongoose.model("Appliance", applianceSchema);
