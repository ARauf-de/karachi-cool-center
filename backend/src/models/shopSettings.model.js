import mongoose from "mongoose";

// Singleton document (key = "main"). Everything the public website shows about the shop lives here.
const shopSettingsSchema = new mongoose.Schema(
    {
        key: { type: String, default: "main", unique: true, immutable: true },
        shopName: { type: String, trim: true, default: "My Repair Shop", maxlength: 80 },
        tagline: { type: String, trim: true, default: "Professional AC & Refrigerator Repair", maxlength: 140 },
        ownerName: { type: String, trim: true, default: "", maxlength: 80 },
        city: { type: String, trim: true, default: "", maxlength: 60 },
        experienceYears: { type: Number, default: 0, min: 0, max: 100 },
        currency: { type: String, trim: true, default: "PKR", maxlength: 10 },
        // Printed on the bill (Dashboard -> Shop settings)
        billServicesLine: { type: String, trim: true, default: "", maxlength: 300 },
        billFooterNote: { type: String, trim: true, default: "", maxlength: 300 },
        nextBillNo: { type: Number, default: 1, min: 1 },
        // Where "new repair request" alerts are e-mailed (falls back to the shop e-mail, then EMAIL_USER)
        notifyEmail: { type: String, trim: true, lowercase: true, default: "" },
        // Home page hero (Dashboard -> Settings). Empty = the built-in wording.
        heroBadge: { type: String, trim: true, default: "", maxlength: 100 },
        heroLine1: { type: String, trim: true, default: "", maxlength: 100 },
        heroHighlight: { type: String, trim: true, default: "", maxlength: 60 },
        heroLine2: { type: String, trim: true, default: "", maxlength: 100 },
        heroSubtitle: { type: String, trim: true, default: "", maxlength: 400 },
        description: { type: String, trim: true, default: "", maxlength: 1000 },
        address: { type: String, trim: true, default: "", maxlength: 300 },
        primaryPhone: { type: String, trim: true, default: "" },
        secondaryPhone: { type: String, trim: true, default: "" },
        email: { type: String, trim: true, lowercase: true, default: "" },
        whatsappNumber: { type: String, trim: true, default: "" },
        whatsappNumber2: { type: String, trim: true, default: "" },
        businessHours: { type: String, trim: true, default: "", maxlength: 300 },
        facebookUrl: { type: String, trim: true, default: "" },
        instagramUrl: { type: String, trim: true, default: "" },
        googleMapsUrl: { type: String, trim: true, default: "" },
        // true after "Create new system": the built-in Karachi Cool Center sample details must never come back
        freshSystem: { type: Boolean, default: false },
        // Paper size of the printed bill (matches the owner's bill book)
        billPaper: { type: String, enum: ["a5", "a4", "a5-landscape", "half-letter"], default: "a5" },
        logoUrl: { type: String, default: "" },
        logoPublicId: { type: String, default: "", select: false }
    },
    { timestamps: true }
);

export default mongoose.models.ShopSettings || mongoose.model("ShopSettings", shopSettingsSchema);
