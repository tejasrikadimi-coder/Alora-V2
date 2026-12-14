import rateLimit from "express-rate-limit";

function buildRateLimitResponse(message) {
  return {
    success: false,
    error: message,
    message,
  };
}

export const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 300,
  standardHeaders: true,
  legacyHeaders: false,
  skip: (req) =>
    req.path === "/health" ||
    req.path === "/health/db" ||
    req.path === "/payments/webhook",
  message: buildRateLimitResponse(
    "Too many requests from this IP. Please try again in a few minutes."
  ),
});

export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: buildRateLimitResponse(
    "Too many authentication attempts. Please wait 15 minutes and try again."
  ),
});

export const paymentLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: true,
  legacyHeaders: false,
  skip: (req) => req.path === "/webhook",
  message: buildRateLimitResponse(
    "Too many payment requests. Please wait a moment and retry."
  ),
});

export const inquiryLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: buildRateLimitResponse(
    "Too many inquiries submitted. Please try again after 15 minutes."
  ),
});

export const reviewLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 15,
  standardHeaders: true,
  legacyHeaders: false,
  message: buildRateLimitResponse(
    "Too many review submissions. Please wait a few minutes and try again."
  ),
});

export function postOnly(limiter) {
  return (req, res, next) =>
    req.method === "POST" ? limiter(req, res, next) : next();
}

export function reviewPostOnly(req, res, next) {
  if (req.method === "POST" && /^\/[^/]+\/reviews\/?$/.test(req.path)) {
    return reviewLimiter(req, res, next);
  }
  return next();
}