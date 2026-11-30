import mongoose from "mongoose";

const { Schema } = mongoose;

const r2 = (n) => Math.round((Number(n) || 0) * 100) / 100;

// BILLING DESIGN: every bill line is typed by the shop (name, quantity, rate). `price` is the line amount (= qty x rate).
// Lines are stored on the repair itself, so later changes to the service list never alter an old bill.
const serviceItemSchema = new Schema(
    {
        service: { type: Schema.Types.ObjectId, ref: "Service" },
        serviceType: { type: String, required: true },
        qty: { type: Number, default: 1, min: 0 },
        rate: { type: Number, min: 0 },
        price: { type: Number, required: true, min: 0 }, // line amount
        // Which appliance of this job the line belongs to (fridge / AC ...). Optional: shown as a group on the bill.
        appliance: { type: Schema.Types.ObjectId, ref: "Appliance" },
        // Is this line covered by the warranty given on the bill? (e.g. compressor yes, cleaning no)
        warrantyCovered: { type: Boolean, default: true }
    },
    { _id: false }
);

// Every payment received is logged, so the bill shows who paid what and when.
const paymentSchema = new Schema(
    {
        amount: { type: Number, required: true, min: 0 },
        date: { type: Date, default: Date.now },
        note: { type: String, trim: true, default: "", maxlength: 120 }
    },
    { _id: true }
);

const repairSchema = new Schema(
    {
        customer: { type: Schema.Types.ObjectId, ref: "Customer", required: true, index: true },
        appliance: { type: Schema.Types.ObjectId, ref: "Appliance", required: true, index: true }, // main appliance of the job
        // ALL appliances brought in with this job (e.g. fridge + AC). Always contains `appliance`; older repairs have it empty.
        appliances: { type: [{ type: Schema.Types.ObjectId, ref: "Appliance" }], default: [], index: true },
        complaint: { type: String, required: true, trim: true, maxlength: 1000 },

        services: [{ type: Schema.Types.ObjectId, ref: "Service" }], // kept for compatibility / quick lookups
        serviceItems: { type: [serviceItemSchema], default: [] },

        itemsTotal: { type: Number, min: 0, default: 0 },            // value of all bill lines
        totalPayment: { type: Number, required: true, min: 0, default: 0 }, // what the customer owes (0 for a free warranty claim)
        amountPaid: { type: Number, min: 0, default: 0 },
        payments: { type: [paymentSchema], default: [] },

        assignedTo: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null, index: true }, // technician doing the job
        status: { type: String, enum: ["pending", "in-progress", "completed", "cancelled"], default: "pending", index: true },
        repairDate: { type: Date, default: Date.now, index: true },
        completedAt: { type: Date },

        // Warranty length = months + days. Starts when the repair is completed.
        warrantyMonths: { type: Number, default: 0, min: 0, max: 60 },
        warrantyDays: { type: Number, default: 0, min: 0, max: 3650 },
        warrantyTerms: { type: String, trim: true, default: "", maxlength: 800 }, // conditions printed on the bill
        warrantyEndDate: { type: Date },

        // Warranty claim: this job was done because something failed during the warranty of an earlier repair.
        isWarrantyClaim: { type: Boolean, default: false, index: true },
        claimFree: { type: Boolean, default: true }, // true = repaired free of charge, no money taken
        warrantyClaimReason: { type: String, trim: true, maxlength: 500 },
        originalRepair: { type: Schema.Types.ObjectId, ref: "Repair" },

        // Bill (invoice) details
        billNo: { type: Number, min: 1, index: true },
        billPartyName: { type: String, trim: true, default: "", maxlength: 100 }, // name printed on the bill if different from the customer
        billNote: { type: String, trim: true, default: "", maxlength: 500 },

        createdBy: { type: Schema.Types.ObjectId, ref: "User" }
    },
    { timestamps: true, toJSON: { virtuals: true }, toObject: { virtuals: true } }
);

// Single place that keeps the money fields consistent.
repairSchema.methods.recalc = function recalc() {
    this.itemsTotal = r2((this.serviceItems || []).reduce((s, i) => s + (i.price || 0), 0));
    this.totalPayment = this.isWarrantyClaim && this.claimFree !== false ? 0 : this.itemsTotal;
    if (this.payments && this.payments.length) this.amountPaid = r2(this.payments.reduce((s, p) => s + (p.amount || 0), 0));
};
repairSchema.pre("validate", function () { this.recalc(); });

repairSchema.virtual("balanceDue").get(function () {
    return Math.max(0, (this.totalPayment || 0) - (this.amountPaid || 0));
});

repairSchema.virtual("paymentStatus").get(function () {
    const total = this.totalPayment || 0;
    const paid = this.amountPaid || 0;
    if (total === 0) return paid > 0 ? "paid" : "no-charge";
    if (paid <= 0) return "unpaid";
    return paid >= total ? "paid" : "partial";
});

repairSchema.virtual("isUnderWarranty").get(function () {
    return !!(this.warrantyEndDate && this.warrantyEndDate.getTime() >= Date.now());
});

export default mongoose.models.Repair || mongoose.model("Repair", repairSchema);
