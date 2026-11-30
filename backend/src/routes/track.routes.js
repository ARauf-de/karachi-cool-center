import { Router } from "express";
import { trackRepair } from "../controllers/track.controller.js";
import { trackLimiter } from "../middleware/security.middleware.js";

const r = Router();
r.post("/", trackLimiter, trackRepair); // public
export default r;
