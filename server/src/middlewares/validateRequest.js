import ApiError from "../utils/ApiError.js";

export default function validateRequest(schema, property = "body") {
  return (req, _res, next) => {
    const result = schema.safeParse(req[property]);
    if (!result.success) {
      return next(new ApiError(400, result.error.issues[0]?.message || "Invalid request."));
    }
    req[property] = result.data;
    return next();
  };
}