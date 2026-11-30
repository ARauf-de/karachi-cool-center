import { Router } from "express";
import { getSummary, downloadBackup, requestResetCode, createNewSystem } from "../controllers/system.controller.js";
import { verifyJWT, authorize } from "../middleware/auth.middleware.js";
import { authLimiter, otpLimiter } from "../middleware/security.middleware.js";

// Admin only, and the destructive part needs password + emailed code + typed confirmation.
const r = Router();
r.use(verifyJWT, authorize("admin"));
r.get("/summary", getSummary);
r.get("/backup", downloadBackup);
r.post("/new-system/code", authLimiter, requestResetCode);
r.post("/new-system", otpLimiter, createNewSystem);
export default r;
