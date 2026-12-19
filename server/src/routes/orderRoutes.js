import { Router } from "express";
import {
  cancelOrder,
  createOrder,
  getOrder,
  listOrders,
} from "../controllers/orderController.js";
import verifyToken from "../middlewares/verifyToken.js";

const router = Router();
router.use(verifyToken);

router.get("/", listOrders);
router.get("/my", listOrders);
router.post("/", createOrder);
router.patch("/:id/cancel", cancelOrder);
router.get("/:id", getOrder);

export default router;