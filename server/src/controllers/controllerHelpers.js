export function notImplemented(feature) {
  return (_req, res) => res.status(501).json({
    error: `${feature} is not implemented yet.`,
  });
}
