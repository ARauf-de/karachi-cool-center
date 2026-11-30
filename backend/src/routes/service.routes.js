import { Router } from "express";
import { createService, getPublicServices, getAllServices, getServiceById, updateService, deleteService } from "../controllers/service.controller.js";
import { verifyJWT, authorize } from "../middleware/auth.middleware.js";

const r = Router();
r.get("/", getPublicServices);                       // public website + repair form picker
r.get("/manage", verifyJWT, getAllServices);         // dashboard (includes hidden services)
r.post("/", verifyJWT, authorize("admin"), createService);
r.get("/:serviceId", verifyJWT, getServiceById);
r.route("/:serviceId").patch(verifyJWT, authorize("admin"), updateService).put(verifyJWT, authorize("admin"), updateService)
    .delete(verifyJWT, authorize("admin"), deleteService);
export default r;
