import crypto from "node:crypto";
import bcrypt from "bcryptjs";
import { OAuth2Client } from "google-auth-library";
import { prisma } from "../config/db.js";
import ApiError from "../utils/ApiError.js";
import asyncHandler from "../utils/asyncHandler.js";
import {
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
} from "../utils/jwt.js";

const REFRESH_COOKIE_NAME = "refreshToken";
const isProduction = process.env.NODE_ENV === "production";
const COOKIE_SAME_SITE = process.env.COOKIE_SAME_SITE || (isProduction ? "none" : "lax");

const refreshCookieClearOptions = {
  httpOnly: true,
  secure: isProduction,
  sameSite: COOKIE_SAME_SITE,
  path: "/",
};

const refreshCookieOptions = {
  ...refreshCookieClearOptions,
  maxAge: 7 * 24 * 60 * 60 * 1000,
};

const USER_PUBLIC_SELECT = {
  id: true,
  name: true,
  email: true,
  phone: true,
  role: true,
  createdAt: true,
};

function buildTokenPayload(user) {
  return {
    id: user.id,
    email: user.email,
    role: user.role,
  };
}

export const register = asyncHandler(async (req, res) => {
  const name = req.body?.name?.trim();
  const email = req.body?.email?.trim().toLowerCase();
  const password = req.body?.password;

  if (!name || !email || !password) {
    throw new ApiError(400, "Name, email, and password are required.");
  }

  if (password.length < 6) {
    throw new ApiError(400, "Password must be at least 6 characters long.");
  }

  const existingUser = await prisma.user.findUnique({ where: { email } });
  if (existingUser) {
    throw new ApiError(409, "An account with this email already exists.");
  }

  const passwordHash = await bcrypt.hash(password, 12);

  const user = await prisma.user.create({
    data: {
      name,
      email,
      passwordHash,
    },
    select: {
      id: true,
      name: true,
      email: true,
      phone: true,
      role: true,
      createdAt: true,
    },
  });

  const payload = buildTokenPayload(user);
  const accessToken = signAccessToken(payload);
  const refreshToken = signRefreshToken(payload);

  res.cookie(REFRESH_COOKIE_NAME, refreshToken, refreshCookieOptions);

  res.status(201).json({
    success: true,
    message: "Account registered successfully",
    data: {
      user,
      accessToken,
    },
  });
});

export const login = asyncHandler(async (req, res) => {
  const email = req.body?.email?.trim().toLowerCase();
  const password = req.body?.password;

  if (!email || !password) {
    throw new ApiError(400, "Email and password are required.");
  }

  const userRecord = await prisma.user.findUnique({ where: { email } });
  if (!userRecord || !userRecord.passwordHash) {
    throw new ApiError(401, "Invalid email or password.");
  }

  const isPasswordValid = await bcrypt.compare(password, userRecord.passwordHash);
  if (!isPasswordValid) {
    throw new ApiError(401, "Invalid email or password.");
  }

  const user = {
    id: userRecord.id,
    name: userRecord.name,
    email: userRecord.email,
    phone: userRecord.phone ?? null,
    role: userRecord.role,
    createdAt: userRecord.createdAt,
  };

  const payload = buildTokenPayload(user);
  const accessToken = signAccessToken(payload);
  const refreshToken = signRefreshToken(payload);

  res.cookie(REFRESH_COOKIE_NAME, refreshToken, refreshCookieOptions);

  res.status(200).json({
    success: true,
    message: "Logged in successfully",
    data: {
      user,
      accessToken,
    },
  });
});

export const refresh = asyncHandler(async (req, res) => {
  const token = req.cookies?.[REFRESH_COOKIE_NAME];
  if (!token) {
    throw new ApiError(401, "Refresh token missing.");
  }

  let decoded;
  try {
    decoded = verifyRefreshToken(token);
  } catch {
    throw new ApiError(401, "Invalid or expired refresh token.");
  }

  const user = await prisma.user.findUnique({
    where: { id: decoded.id },
    select: {
      id: true,
      name: true,
      email: true,
      phone: true,
      role: true,
      createdAt: true,
    },
  });

  if (!user) {
    throw new ApiError(401, "User no longer exists.");
  }

  const payload = buildTokenPayload(user);
  const accessToken = signAccessToken(payload);
  const newRefreshToken = signRefreshToken(payload);

  res.cookie(REFRESH_COOKIE_NAME, newRefreshToken, refreshCookieOptions);

  res.status(200).json({
    success: true,
    message: "Access token refreshed",
    data: {
      user,
      accessToken,
    },
  });
});

export const googleLogin = asyncHandler(async (req, res) => {
  const credential =
    typeof req.body?.credential === "string" ? req.body.credential.trim() : "";

  if (!credential) {
    throw new ApiError(400, "Google credential is required.");
  }

  const googleClientId = process.env.GOOGLE_CLIENT_ID?.trim();
  if (!googleClientId) {
    throw new ApiError(500, "Google OAuth is not configured on the server.");
  }

  let ticket;
  try {
    const googleClient = new OAuth2Client(googleClientId);
    ticket = await googleClient.verifyIdToken({
      idToken: credential,
      audience: googleClientId,
    });
  } catch {
    throw new ApiError(401, "Invalid or expired Google ID token.");
  }

  const googlePayload = ticket.getPayload();
  if (!googlePayload?.email || googlePayload.email_verified !== true) {
    throw new ApiError(401, "Google account email is not verified.");
  }

  const email = googlePayload.email.trim().toLowerCase();
  const name = googlePayload.name?.trim() || email.split("@")[0] || "Customer";
  const passwordHash = await bcrypt.hash(crypto.randomBytes(32).toString("hex"), 12);

  const user = await prisma.user.upsert({
    where: { email },
    update: {},
    create: {
      name,
      email,
      passwordHash,
      role: "CUSTOMER",
    },
    select: USER_PUBLIC_SELECT,
  });

  const payload = buildTokenPayload(user);
  const accessToken = signAccessToken(payload);
  const refreshToken = signRefreshToken(payload);

  res.cookie(REFRESH_COOKIE_NAME, refreshToken, refreshCookieOptions);

  res.status(200).json({
    success: true,
    message: "Logged in with Google successfully",
    data: {
      user,
      accessToken,
    },
  });
});

export const logout = asyncHandler(async (_req, res) => {
  res.clearCookie(REFRESH_COOKIE_NAME, refreshCookieClearOptions);
  res.clearCookie("token", refreshCookieClearOptions);

  res.status(200).json({
    success: true,
    message: "Logged out successfully",
    data: null,
  });
});

export const getCurrentUser = asyncHandler(async (req, res) => {
  const user = await prisma.user.findUnique({
    where: { id: req.user.id },
    select: {
      id: true,
      name: true,
      email: true,
      phone: true,
      role: true,
      createdAt: true,
    },
  });

  if (!user) {
    throw new ApiError(404, "User not found.");
  }

  res.status(200).json({
    success: true,
    message: "Current user fetched",
    data: { user },
  });
});