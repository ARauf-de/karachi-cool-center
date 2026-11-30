import { Router } from "express";
import { createExpense, getExpenses, updateExpense, deleteExpense } from "../controllers/expense.controller.js";
import { verifyJWT, authorize } from "../middleware/auth.middleware.js";

// Money matters are for the admin only.
const r = Router();
r.use(verifyJWT, authorize("admin"));
r.route("/").get(getExpenses).post(createExpense);
r.route("/:expenseId").patch(updateExpense).put(updateExpense).delete(deleteExpense);
export default r;
