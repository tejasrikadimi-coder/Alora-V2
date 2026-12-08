import { Router } from "express";
import { getProductBySlug, listProducts , createProduct,updateProduct,deleteProduct,createProductReview,} from "../controllers/productController.js";

// Authenticated Verified Buyer Review
const router = Router();

router.get("/", listProducts);
router.get("/:slug", getProductBySlug);
router.post("/", createProduct);
router.put("/:id", updateProduct);
router.delete("/:id", deleteProduct);
router.post("/:id/reviews", verifyToken, createProductReview);

export default router;