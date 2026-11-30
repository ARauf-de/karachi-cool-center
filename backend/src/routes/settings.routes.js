import { Router } from "express";
import { getSettings, updateSettings } from "../controllers/settings.controller.js";
import { verifyJWT, authorize } from "../middleware/auth.middleware.js";
import upload from "../middleware/multer.middleware.js";

const r = Router();
r.get("/", getSettings); // public: the website reads shop info from here
r.put("/", verifyJWT, authorize("admin"), upload.single("logo"), updateSettings);
r.patch("/", verifyJWT, authorize("admin"), upload.single("logo"), updateSettings);
export default r;
