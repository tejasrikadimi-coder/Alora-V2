import { Router } from "express";
import {
  createRazorpayOrder,
  handleRazorpayWebhook,
  verifyRazorpayPayment,
} from "../controllers/paymentController.js";
import verifyToken from "../middlewares/verifyToken.js";

const router = Router();

router.post("/webhook", handleRazorpayWebhook);
router.post("/razorpay/order", verifyToken, createRazorpayOrder);
router.post("/razorpay/verify", verifyToken, verifyRazorpayPayment);

export default router;
