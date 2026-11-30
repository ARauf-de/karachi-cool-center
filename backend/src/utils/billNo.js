import ShopSettings from "../models/shopSettings.model.js";

// Running bill number (1, 2, 3 ...). The shop can continue its paper bill book by setting
// "Next bill number" in Dashboard -> Shop settings (e.g. 308). Atomic, so two bills never get the same number.
export const takeBillNo = async () => {
    await ShopSettings.updateOne({ key: "main" }, { $setOnInsert: { key: "main" } }, { upsert: true });
    await ShopSettings.updateOne({ key: "main", nextBillNo: { $exists: false } }, { $set: { nextBillNo: 1 } });
    const before = await ShopSettings.findOneAndUpdate({ key: "main" }, { $inc: { nextBillNo: 1 } }, { new: false }).lean();
    const n = Number(before?.nextBillNo);
    return Number.isInteger(n) && n >= 1 ? n : 1;
};
