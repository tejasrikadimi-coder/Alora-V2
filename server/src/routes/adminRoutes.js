import { Router } from "express";
import {
  getAdminOrder,
  getAdminStats,
  listAdminOrders,
  updateOrderStatus,
} from "../controllers/adminController.js";
import requireAdmin from "../middlewares/requireAdmin.js";
import verifyToken from "../middlewares/verifyToken.js";

const router = Router();
router.use(verifyToken, requireAdmin);

router.get("/stats", getAdminStats);
router.get("/dashboard", getAdminStats);
router.get("/orders", listAdminOrders);
router.get("/orders/:id", getAdminOrder);
router.patch("/orders/:id/status", updateOrderStatus);

export default router;
