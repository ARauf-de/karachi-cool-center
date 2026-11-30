import { Router } from "express";
import { createServiceRequest, getServiceRequests, updateServiceRequestStatus, convertServiceRequest, deleteServiceRequest } from "../controllers/serviceRequest.controller.js";
import { verifyJWT, authorize } from "../middleware/auth.middleware.js";
import { publicFormLimiter } from "../middleware/security.middleware.js";

const r = Router();
r.post("/", publicFormLimiter, createServiceRequest); // public
r.get("/", verifyJWT, getServiceRequests);
r.patch("/:requestId/status", verifyJWT, updateServiceRequestStatus);
r.post("/:requestId/convert", verifyJWT, convertServiceRequest);
r.delete("/:requestId", verifyJWT, authorize("admin"), deleteServiceRequest);
export default r;
