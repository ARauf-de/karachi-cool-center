import dns from "node:dns/promises";
import dnsCb from "node:dns";
import mongoose from "mongoose";
import { ensureDefaults } from "./seed.js";

// Optional: some networks cannot resolve mongodb+srv:// records. Opt-in via env (was hard-coded before).
if (process.env.DNS_SERVERS) {
    const servers = process.env.DNS_SERVERS.split(",").map((s) => s.trim()).filter(Boolean);
    // The MongoDB driver may use either API; set both so SRV/TXT lookups really use these servers.
    dns.setServers(servers);
    dnsCb.setServers(servers);
}
dnsCb.setDefaultResultOrder?.("ipv4first"); // Atlas hosts are IPv4; avoids timeouts on broken IPv6 DNS

// Serverless-safe: cache the connection PROMISE on globalThis so concurrent cold-start
// requests share one connection and warm invocations reuse it.
const cache = (globalThis.__mongooseCache ||= { conn: null, promise: null, seeded: false });

const connectDB = async () => {
    if (cache.conn && mongoose.connection.readyState === 1) return cache.conn;

    const uri = process.env.MONGODB_URI;
    if (!uri) throw new Error("MONGODB_URI is not set");

    if (!cache.promise) {
        mongoose.set("strictQuery", true);
        cache.promise = mongoose
            .connect(uri, { bufferCommands: false, maxPoolSize: 5, serverSelectionTimeoutMS: 15000, family: 4 })
            .then((m) => m);
    }
    try {
        cache.conn = await cache.promise;
    } catch (err) {
        cache.promise = null; // allow retry on next request
        console.error('MONGODB CONNECTION FAILURE:', err.name, err.message);
        throw err;
    }
    // First run: put the shop details + service list in place. Never fatal, never overwrites the owner's edits.
    if (!cache.seeded) {
        cache.seeded = true;
        try {
            await ensureDefaults();
        } catch (err) {
            cache.seeded = false;
            console.error("Default data seeding failed (will retry on a later request):", err.message);
        }
    }
    return cache.conn;
};

export default connectDB;
