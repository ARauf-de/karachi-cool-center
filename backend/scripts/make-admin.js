// Makes an existing account an approved, verified ADMIN.  Use when nobody can approve the account (e.g. locked out).
//   node scripts/make-admin.js you@example.com
//   node scripts/make-admin.js --list        (shows all accounts and their state)
import "dotenv/config";
import mongoose from "mongoose";
import connectDB from "../src/db/index.js";
import User from "../src/models/user.model.js";

const arg = (process.argv[2] || "").trim();
if (!arg) { console.log("Usage: node scripts/make-admin.js <email-or-username>   |   --list"); process.exit(1); }

await connectDB();
try {
    if (arg === "--list") {
        const all = await User.find().select("username email role isApproved isVerified").lean();
        if (!all.length) console.log("No accounts yet: just register on /register, the first account becomes admin.");
        for (const u of all) console.log(`${u.username} | ${u.email} | ${u.role} | approved:${u.isApproved} | verified:${u.isVerified}`);
    } else {
        const rx = new RegExp(`^${arg.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, "i");
        const u = await User.findOne({ $or: [{ email: rx }, { username: rx }] });
        if (!u) { console.log("No account found with that email / username. Run with --list to see accounts."); process.exitCode = 1; }
        else {
            u.role = "admin"; u.isApproved = true; u.isVerified = true; u.failedLogins = 0; u.lockUntil = undefined;
            await u.save({ validateBeforeSave: false });
            console.log(`Done: ${u.email} is now an approved admin. You can log in.`);
        }
    }
} finally { await mongoose.disconnect(); }
