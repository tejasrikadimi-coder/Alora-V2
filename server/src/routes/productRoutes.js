import { Router } from "express";
import { z } from "zod";
import {
  createProduct,
  createProductReview,
  deleteProduct,
  getProductBySlug,
  listProducts,
  updateProduct,
} from "../controllers/productController.js";
import requireAdmin from "../middlewares/requireAdmin.js";
import { uploadSingleProductImage } from "../middlewares/uploadMiddleware.js";
import validateRequest from "../middlewares/validateRequest.js";
import verifyToken from "../middlewares/verifyToken.js";

const router = Router();

const booleanFromForm = z.preprocess((val) => {
  if (val === "true" || val === "1" || val === true) return true;
  if (val === "false" || val === "0" || val === false) return false;
  return val;
}, z.boolean());

const createProductSchema = z.object({
  name: z.string().trim().min(2, "Product name must be at least 2 characters.").max(150),
  category: z.string().trim().min(2).max(60).optional(),
  description: z.string().trim().max(2000).optional().nullable(),
  price: z.coerce.number().positive("Price must be greater than 0."),
  stock: z.coerce.number().int("Stock must be a whole number.").min(0, "Stock cannot be negative.").optional(),
  imageUrl: z.string().trim().url("imageUrl must be a valid URL.").optional().nullable(),
  isActive: booleanFromForm.optional(),
});

const updateProductSchema = createProductSchema.partial();

// Public catalog routes (Phase 2.3)
router.get("/", listProducts);
router.get("/:slug", getProductBySlug);

// Authenticated Verified Buyer Review (Phase 2.6)
router.post("/:id/reviews", verifyToken, createProductReview);

// Admin-protected product & media routes (Phase 2.4)
router.post(
  "/",
  verifyToken,
  requireAdmin,
  uploadSingleProductImage,
  validateRequest(createProductSchema),
  createProduct
);

router.put(
  "/:id",
  verifyToken,
  requireAdmin,
  uploadSingleProductImage,
  validateRequest(updateProductSchema),
  updateProduct
);

router.delete("/:id", verifyToken, requireAdmin, deleteProduct);

export default router;
