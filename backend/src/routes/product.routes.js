import { Router } from "express";
import { createProduct, getProducts, getProduct, updateProduct, deleteProduct, getPublicProducts, getUploadSignature } from "../controllers/product.controller.js";
import { verifyJWT, authorize } from "../middleware/auth.middleware.js";
import { uploadMedia } from "../middleware/multer.middleware.js";

const r = Router();
r.get("/public", getPublicProducts); // website: used items for sale
r.use(verifyJWT);
r.get("/upload-signature", getUploadSignature); // before /:productId
r.route("/").get(getProducts).post(uploadMedia, createProduct);
r.route("/:productId").get(getProduct).patch(uploadMedia, updateProduct).put(uploadMedia, updateProduct).delete(authorize("admin"), deleteProduct);
export default r;
