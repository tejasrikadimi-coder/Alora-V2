import { Router } from "express";
import {
  addToCart,
  clearCart,
  getCart,
  removeFromCart,
  syncCart,
  updateCartItem,
} from "../controllers/cartController.js";
import verifyToken from "../middlewares/verifyToken.js";

const router = Router();

router.use(verifyToken);

router.get("/", getCart);
router.post("/", addToCart);
router.post("/items", addToCart);
router.post("/sync", syncCart);
router.put("/:productId", updateCartItem);
router.put("/items/:productId", updateCartItem);
router.delete("/:productId", removeFromCart);
router.delete("/items/:productId", removeFromCart);
router.delete("/", clearCart);

export default router;
