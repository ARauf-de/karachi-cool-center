import express from "express";
import cors from "cors";
import mongoose from "mongoose";
import helmet from "helmet";
import cookieParser from "cookie-parser";
import connectDB from "./db/index.js";
import routes from "./routes/index.js";
import ApiError from "./utils/ApiError.js";
import { apiLimiter, sanitizeBody } from "./middleware/security.middleware.js";
import { notFound, errorHandler } from "./middleware/error.middleware.js";

const app = express();

app.set("trust proxy", 1); // Vercel sits behind a proxy; needed for correct client IPs in rate limiting
app.disable("x-powered-by");
app.use(helmet({ crossOriginResourcePolicy: { policy: "cross-origin" } }));

// CORS_ORIGIN = comma separated list, e.g. "http://localhost:5173,https://my-shop.vercel.app"
const allowedOrigins = (process.env.CORS_ORIGIN || "http://localhost:5173").split(",").map((o) => o.trim().replace(/\/$/, "")).filter(Boolean);
app.use(
    cors({
        origin: (origin, cb) => {
            if (!origin || allowedOrigins.includes(origin)) return cb(null, true);
            cb(new ApiError(403, "Origin not allowed by CORS"));
        },
        credentials: true,
        methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"]
    })
);

app.use(express.json({ limit: "100kb" }));
app.use(express.urlencoded({ extended: true, limit: "100kb" }));
app.use(cookieParser());
app.use(sanitizeBody);

app.get("/", (req, res) => res.status(200).json({ success: true, message: "Repair shop API is running" }));
app.get("/api/health", (req, res) => res.status(200).json({ success: true, status: "ok", database: mongoose.connection.readyState === 1 ? "connected" : "not connected", time: new Date().toISOString() }));

app.use("/api", apiLimiter);
app.use(["/api/auth", "/api/reports", "/api/expenses", "/api/track", "/api/activity", "/api/alerts"], (req, res, next) => { res.set("Cache-Control", "no-store"); next(); });

// Serverless-safe: (re)uses a cached connection; only connects when an API route actually needs it.
app.use("/api", async (req, res, next) => {
    try {
        await connectDB();
        next();
    } catch (err) {
        console.error("MongoDB connection error:", err.message);
        next(new ApiError(503, "Database is unavailable. Please try again shortly."));
    }
});

app.use("/api", routes);

app.use(notFound);
app.use(errorHandler);

export default app;
