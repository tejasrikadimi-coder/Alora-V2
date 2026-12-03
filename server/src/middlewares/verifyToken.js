import ApiError from "../utils/ApiError.js";
import { verifyToken } from "../utils/jwt.js";

export default function verifyRequestToken(req, _res, next) {
  const authorization = req.get("authorization");
  const token = req.cookies?.token || (authorization?.startsWith("Bearer ") ? authorization.slice(7) : null);
  if (!token) return next(new ApiError(401, "Authentication required."));

  try {
    req.user = verifyToken(token);
    return next();
  } catch (error) {
    if (error.name === "TokenExpiredError" || error.name === "JsonWebTokenError") {
      return next(new ApiError(401, "Invalid or expired token."));
    }
    return next(error);
  }
}
