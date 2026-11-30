import { Router } from "express";
import { listTeam, listAssignable, updateTeamMember, removeTeamMember } from "../controllers/team.controller.js";
import { verifyJWT, authorize } from "../middleware/auth.middleware.js";

const r = Router();
r.get("/assignable", verifyJWT, listAssignable); // any signed-in staff: names for the "assign to" list
r.use(verifyJWT, authorize("admin"));
r.get("/", listTeam);
r.patch("/:userId", updateTeamMember);
r.delete("/:userId", removeTeamMember);
export default r;
