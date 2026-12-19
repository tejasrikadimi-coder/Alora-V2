export default function errorHandler(error, _req, res, _next) {
  let statusCode = Number.isInteger(error?.statusCode) ? error.statusCode : 500;
  let message = error?.message || "Internal server error";

  if (error?.code === "P2002") {
    statusCode = 409;
    message = "A record with this value already exists.";
  } else if (error?.code === "P2025") {
    statusCode = 404;
    message = "Requested record was not found.";
  }

  if (statusCode >= 500) {
    console.error(error);
    message = "Internal server error";
  }

  res.status(statusCode).json({
    success: false,
    error: message,
    message,
  const statusCode = Number.isInteger(error.statusCode) ? error.statusCode : 500;
  if (statusCode >= 500) console.error(error);

  res.status(statusCode).json({
    success: false,
    message: statusCode >= 500 ? "Internal server error" : error.message,
    data: null,
    ...(error.errors?.length > 0 && { errors: error.errors }),
  });
}