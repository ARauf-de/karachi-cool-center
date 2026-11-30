import mongoose from "mongoose";

const customerSchema = new mongoose.Schema(
    {
        customerName: { type: String, required: true, trim: true, index: true, maxlength: 100 },
        customerPhone_no: { type: String, required: true, trim: true, index: true },
        customerAddress: { type: String, trim: true, default: "", maxlength: 300 }
    },
    { timestamps: true }
);

export default mongoose.models.Customer || mongoose.model("Customer", customerSchema);
