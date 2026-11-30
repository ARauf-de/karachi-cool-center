import { Router } from "express";
import { createRepair, getAllRepairs, getRepairById, getWarrantyCandidates, getWarranties, getFollowups, assignBillNo, updateRepair, deleteRepair } from "../controllers/repair.controller.js";
import { verifyJWT, authorize } from "../middleware/auth.middleware.js";

const r = Router();
r.use(verifyJWT);
r.route("/").get(getAllRepairs).post(createRepair);
r.get("/warranty-candidates", getWarrantyCandidates); // these two must stay above "/:repairId"
r.get("/warranties", getWarranties);
r.get("/followups", getFollowups);
r.post("/:repairId/bill-no", assignBillNo);
r.route("/:repairId").get(getRepairById).patch(updateRepair).put(updateRepair).delete(authorize("admin"), deleteRepair);
export default r;
