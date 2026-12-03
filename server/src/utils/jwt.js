import jwt from "jsonwebtoken";

function getSecret() {
  const secret = process.env.JWT_SECRET;
  if (!secret) throw new Error("JWT_SECRET must be configured.");
  return secret;
}

export function signToken(payload, options = {}) {
  return jwt.sign(payload, getSecret(), { expiresIn: "1h", ...options });
}

export function verifyToken(token) {
  return jwt.verify(token, getSecret());
}
