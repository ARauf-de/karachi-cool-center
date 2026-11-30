import { Router } from "express";
import { getActivity } from "../controllers/activity.controller.js";
import { verifyJWT, authorize } from "../middleware/auth.middleware.js";

const r = Router();
r.use(verifyJWT, authorize("admin"));
r.get("/", getActivity);
export default r;
