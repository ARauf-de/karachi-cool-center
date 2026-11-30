import { Router } from "express";
import { getSummary } from "../controllers/report.controller.js";
import { verifyJWT, authorize } from "../middleware/auth.middleware.js";

const r = Router();
r.use(verifyJWT, authorize("admin"));
r.get("/summary", getSummary);
export default r;
