import cookieParser from "cookie-parser";
import cors from "cors";
import express from "express";
import helmet from "helmet";
import { prisma } from "./config/db.js";
import errorHandler from "./middlewares/errorHandler.js";
import {
  apiLimiter,
  authLimiter,
  inquiryLimiter,
  paymentLimiter,
  postOnly,
  reviewPostOnly,
} from "./middlewares/rateLimiters.js";
import addressRoutes from "./routes/addressRoutes.js";
import adminRoutes from "./routes/adminRoutes.js";
import authRoutes from "./routes/authRoutes.js";
import cartRoutes from "./routes/cartRoutes.js";
import inquiryRoutes from "./routes/inquiryRoutes.js";
import orderRoutes from "./routes/orderRoutes.js";
import paymentRoutes from "./routes/paymentRoutes.js";
import productRoutes from "./routes/productRoutes.js";
import userRoutes from "./routes/userRoutes.js";
import wishlistRoutes from "./routes/wishlistRoutes.js";

const app = express();

// Trust single reverse proxy hop (Render / Railway) so IP rate limits & secure cookies work accurately
app.set("trust proxy", 1);

const allowedOrigins = (process.env.CLIENT_ORIGIN || "http://localhost:5173")
  .split(",")
  .map((origin) => origin.trim().replace(/\/+$/, ""))
  .filter(Boolean);

app.use(helmet());
app.use(
  cors({
    origin(origin, callback) {
      // Allow server-to-server calls, health checks, and webhooks with no Origin header
      if (!origin) return callback(null, true);
      const normalized = origin.trim().replace(/\/+$/, "");
      if (allowedOrigins.includes(normalized)) {
        return callback(null, true);
      }
      return callback(null, false);
    },
    credentials: true,
  })
);

// Keep raw body strictly for Razorpay webhook signature verification before JSON parsing
app.use("/api/payments/webhook", express.raw({ type: "application/json", limit: "1mb" }));
app.use(express.json({ limit: "1mb" }));
app.use(cookieParser());

// Health endpoints (excluded from rate limiter)
app.get("/api/health", (_req, res) => {
  res.status(200).json({
    status: "ok",
    service: "alora-api",
    env: process.env.NODE_ENV || "development",
    uptimeSeconds: Math.floor(process.uptime()),
  });
});

app.get("/api/health/db", async (_req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    res.status(200).json({ status: "ok", database: "connected" });
  } catch (error) {
    console.error("Database health check failed:", error);
    res.status(503).json({ status: "error", database: "unavailable" });
  }
});

// Global API rate limiter
app.use("/api", apiLimiter);

// Strict route-level rate limiters for sensitive auth endpoints
app.use("/api/auth/login", authLimiter);
app.use("/api/auth/register", authLimiter);
app.use("/api/auth/google", authLimiter);

app.use("/api/auth", authRoutes);
app.use("/api/products", reviewPostOnly, productRoutes);
app.use("/api/cart", cartRoutes);
app.use("/api/wishlist", wishlistRoutes);
app.use("/api/orders", orderRoutes);
app.use("/api/payments", paymentLimiter, paymentRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/inquiries", postOnly(inquiryLimiter), inquiryRoutes);
app.use("/api/users", userRoutes);
app.use("/api/addresses", addressRoutes);

app.use((_req, res) => {
  res.status(404).json({ success: false, error: "Not found", message: "Not found" });
});
app.use(errorHandler);

export default app;