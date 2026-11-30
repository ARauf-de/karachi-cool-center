import mongoose from "mongoose";

// Money the shop spends (parts, gas, rent, salary ...). Together with payments received it gives the profit in Reports.
const expenseSchema = new mongoose.Schema(
    {
        title: { type: String, required: true, trim: true, maxlength: 100 },
        amount: { type: Number, required: true, min: 0 },
        category: { type: String, trim: true, default: "Other", maxlength: 40, index: true },
        date: { type: Date, default: Date.now, index: true },
        note: { type: String, trim: true, default: "", maxlength: 300 },
        createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" }
    },
    { timestamps: true }
);

export default mongoose.models.Expense || mongoose.model("Expense", expenseSchema);
