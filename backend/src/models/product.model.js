import mongoose from "mongoose";

const { Schema } = mongoose;

// Used / new appliances the shop BUYS from customers or SELLS to customers (mostly ACs).
//   to-buy   : a customer offers it to us (not bought yet)
//   in-stock : we own it and it is for sale
//   sold     : sold to a customer
//   dropped  : deal did not happen
const productSchema = new Schema(
    {
        productType: { type: String, required: true, trim: true, maxlength: 40, index: true }, // Split AC, Window AC, Fridge ...
        brand: { type: String, required: true, trim: true, maxlength: 60 },
        model: { type: String, trim: true, default: "", maxlength: 60 },
        technology: { type: String, enum: ["inverter", "non-inverter", "na"], default: "na" },
        capacity: { type: String, trim: true, default: "", maxlength: 30 }, // 1 Ton, 1.5 Ton, 12 cu ft ...
        condition: { type: String, trim: true, default: "", maxlength: 40 },
        notes: { type: String, trim: true, default: "", maxlength: 600 },
        photos: { type: [{ url: String, publicId: String, _id: false }], default: [] },
        videos: { type: [{ url: String, publicId: String, _id: false }], default: [] }, // up to 2 short videos

        status: { type: String, enum: ["to-buy", "in-stock", "sold", "dropped"], default: "in-stock", index: true },

        // who we bought it from / who offers it
        sellerName: { type: String, trim: true, default: "", maxlength: 100 },
        sellerPhone: { type: String, trim: true, default: "", maxlength: 30 },
        buyPrice: { type: Number, min: 0, default: null }, // offered / paid price
        buyDate: { type: Date, default: null },

        // for sale
        askingPrice: { type: Number, min: 0, default: null },
        showOnWebsite: { type: Boolean, default: false },
        showPrice: { type: Boolean, default: true },

        // who we sold it to
        buyerName: { type: String, trim: true, default: "", maxlength: 100 },
        buyerPhone: { type: String, trim: true, default: "", maxlength: 30 },
        soldPrice: { type: Number, min: 0, default: null },
        soldDate: { type: Date, default: null },

        createdBy: { type: Schema.Types.ObjectId, ref: "User" }
    },
    { timestamps: true, toJSON: { virtuals: true }, toObject: { virtuals: true } }
);

productSchema.virtual("profit").get(function () {
    return this.status === "sold" && this.soldPrice != null && this.buyPrice != null ? this.soldPrice - this.buyPrice : null;
});

export default mongoose.models.Product || mongoose.model("Product", productSchema);
