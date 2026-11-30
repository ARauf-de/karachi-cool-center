import { Router } from "express";
import { createAppliance, getAllAppliances, getApplianceById, updateAppliance, deleteAppliance } from "../controllers/appliance.controller.js";
import { verifyJWT, authorize } from "../middleware/auth.middleware.js";

const r = Router();
r.use(verifyJWT);
r.route("/").get(getAllAppliances).post(createAppliance);
r.route("/:applianceId").get(getApplianceById).patch(updateAppliance).put(updateAppliance).delete(authorize("admin"), deleteAppliance);
export default r;
