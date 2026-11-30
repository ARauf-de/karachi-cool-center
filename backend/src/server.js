import "dotenv/config";
import app from "./app.js";
import connectDB from "./db/index.js";

const REQUIRED = ["MONGODB_URI", "ACCESS_TOKEN_SECRET", "REFRESH_TOKEN_SECRET"];
const missing = REQUIRED.filter((k) => !process.env[k]);
if (missing.length) {
    console.error(`Missing required environment variables: ${missing.join(", ")}\nCopy .env.example to .env and fill them in.`);
    process.exit(1);
}
for (const k of ["CLOUDINARY_CLOUD_NAME", "EMAIL_USER"]) {
    if (!process.env[k]) console.warn(`[warn] ${k} is not set - ${k.startsWith("CLOUD") ? "image uploads" : "real OTP emails (dev mode prints codes to the console)"} will not work.`);
}

const port = process.env.PORT || 5000;
// Start listening FIRST. If the database is unreachable the API stays up (so the website's proxy does not answer
// with an empty 500) and every request retries the connection; /api/health tells you the state.
app.listen(port, () => console.log(`API listening on http://localhost:${port}`));
try {
    await connectDB();
    console.log("MongoDB connected.");
} catch (err) {
    console.error(`\n[!] Could not connect to MongoDB: ${err.message}\n    Check MONGODB_URI in backend/.env (Atlas user/password, Network Access 0.0.0.0/0, or DNS_SERVERS=1.1.1.1,8.8.8.8).\n    The server keeps running and will retry on the next request.\n`);
}
