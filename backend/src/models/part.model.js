import mongoose from "mongoose";

// Spare parts / material in the shop (compressors, gas, capacitors, PCBs ...). Stock goes up and down through `movements`.
const moveSchema = new mongoose.Schema(
    { delta: { type: Number, required: true }, note: { type: String, trim: true, default: "", maxlength: 120 }, by: { type: String, default: "" }, at: { type: Date, default: Date.now } },
    { _id: false }
);

const partSchema = new mongoose.Schema(
    {
        name: { type: String, required: true, trim: true, maxlength: 80, index: true },
        category: { type: String, trim: true, default: "General", maxlength: 40 },
        qty: { type: Number, default: 0, min: 0 },
        unit: { type: String, trim: true, default: "pcs", maxlength: 15 },
        cost: { type: Number, min: 0, default: 0 },      // what one costs us
        price: { type: Number, min: 0, default: 0 },     // what we usually charge
        minQty: { type: Number, min: 0, default: 2 },    // warn when stock is at or below this
        location: { type: String, trim: true, default: "", maxlength: 60 },
        note: { type: String, trim: true, default: "", maxlength: 300 },
        movements: { type: [moveSchema], default: [] }
    },
    { timestamps: true, toJSON: { virtuals: true } }
);
partSchema.virtual("low").get(function () { return this.qty <= this.minQty; });

export default mongoose.models.Part || mongoose.model("Part", partSchema);
