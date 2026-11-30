// Usage:  npm run seed            -> fill in Karachi Cool Center details + services if the database is still empty
//         npm run seed -- --force -> RESET shop settings and the service list to the defaults (asks nothing, be careful)
import "dotenv/config";
import mongoose from "mongoose";
import connectDB from "../src/db/index.js";
import { ensureDefaults } from "../src/db/seed.js";

const force = process.argv.includes("--force");
try {
    await connectDB();
    const r = await ensureDefaults({ force });
    console.log(`Done. Settings ${r.settingsChanged ? "updated" : "left as they were"}, ${r.servicesAdded} service(s) added.`);
} catch (e) {
    console.error("Seed failed:", e.message);
    process.exitCode = 1;
} finally {
    await mongoose.disconnect();
}
