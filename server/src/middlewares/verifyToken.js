import ApiError from "../utils/ApiError.js";
import { verifyAccessToken } from "../utils/jwt.js";

export default function verifyToken(req, _res, next) {
  const authorization = req.get("authorization");
  const token = authorization?.startsWith("Bearer ")
    ? authorization.slice(7).trim()
    : null;

  if (!token) {
    return next(new ApiError(401, "Access token required."));
  }

  try {
    req.user = verifyAccessToken(token);
    return next();
  } catch (error) {
    if (error.name === "TokenExpiredError" || error.name === "JsonWebTokenError") {
      return next(new ApiError(401, "Invalid or expired access token."));
    }
    return next(error);
  }
}