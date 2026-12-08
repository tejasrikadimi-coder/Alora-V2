import jwt from "jsonwebtoken";

function getAccessSecret() {
  const secret = process.env.JWT_SECRET;
  if (!secret) throw new Error("JWT_SECRET must be configured.");
  return secret;
}

function getRefreshSecret() {
  return process.env.JWT_REFRESH_SECRET || getAccessSecret();
}

export function signAccessToken(payload, options = {}) {
  return jwt.sign(payload, getAccessSecret(), { expiresIn: "15m", ...options });
}

export function signRefreshToken(payload, options = {}) {
  return jwt.sign(payload, getRefreshSecret(), { expiresIn: "7d", ...options });
}

export function verifyAccessToken(token) {
  return jwt.verify(token, getAccessSecret());
}

export function verifyRefreshToken(token) {
  return jwt.verify(token, getRefreshSecret());
}

export const signToken = signAccessToken;
export const verifyToken = verifyAccessToken;