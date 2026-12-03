import { Router } from "express";
import { createOrder, getOrder, listOrders } from "../controllers/orderController.js";
import verifyToken from "../middlewares/verifyToken.js";

const router = Router();
router.use(verifyToken);
router.get("/", listOrders);
router.get("/:id", getOrder);
router.post("/", createOrder);

export default router;
