import { Router } from "express";
import { createPart, getParts, getPart, updatePart, adjustPart, deletePart } from "../controllers/part.controller.js";
import { verifyJWT, authorize } from "../middleware/auth.middleware.js";

const r = Router();
r.use(verifyJWT);
r.route("/").get(getParts).post(createPart);
r.post("/:partId/adjust", adjustPart);
r.route("/:partId").get(getPart).patch(updatePart).put(updatePart).delete(authorize("admin"), deletePart);
export default r;
