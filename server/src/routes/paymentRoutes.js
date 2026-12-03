import { Router } from "express";
import { createPaymentOrder, verifyPayment } from "../controllers/paymentController.js";
import verifyToken from "../middlewares/verifyToken.js";

const router = Router();
router.use(verifyToken);
router.post("/orders", createPaymentOrder);
router.post("/verify", verifyPayment);

export default router;
