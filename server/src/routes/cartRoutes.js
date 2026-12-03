import { Router } from "express";
import { addToCart, getCart, removeFromCart } from "../controllers/cartController.js";
import verifyToken from "../middlewares/verifyToken.js";

const router = Router();
router.use(verifyToken);
router.get("/", getCart);
router.post("/items", addToCart);
router.delete("/items/:id", removeFromCart);

export default router;
