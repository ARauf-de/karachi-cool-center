import { Router } from "express";
import { createCustomer, getAllCustomers, getCustomerById, updateCustomer, deleteCustomer } from "../controllers/customer.controller.js";
import { createAppliance } from "../controllers/appliance.controller.js";
import { verifyJWT, authorize } from "../middleware/auth.middleware.js";

const r = Router();
r.use(verifyJWT);
r.route("/").get(getAllCustomers).post(createCustomer);
r.post("/:customerId/appliances", createAppliance);
r.route("/:customerId").get(getCustomerById).patch(updateCustomer).put(updateCustomer).delete(authorize("admin"), deleteCustomer);
export default r;
