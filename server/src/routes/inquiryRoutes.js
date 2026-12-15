import { Router } from "express";
import jwt from "jsonwebtoken";
import { createInquiry } from "../controllers/inquiryController.js";
import { uploadSingleProductImage } from "../middlewares/uploadMiddleware.js";

const router = Router();

const attachOptionalUser = (req, _res, next) => {
  const authHeader = req.headers.authorization;
  if (authHeader?.startsWith("Bearer ")) {
    const token = authHeader.slice(7);
    try {
      const accessSecret =
        process.env.JWT_ACCESS_SECRET || process.env.JWT_SECRET;
      const decoded = jwt.verify(token, accessSecret);
      req.user = {
        id: decoded.sub || decoded.id || decoded.userId,
        role: decoded.role,
      };
    } catch {
      // Ignore invalid/expired optional token and treat as guest inquiry
    }
  }
  next();
};

router.post("/", attachOptionalUser, uploadSingleProductImage, createInquiry);

export default router;