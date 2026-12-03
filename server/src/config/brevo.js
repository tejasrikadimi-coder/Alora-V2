export function getBrevoApiKey() {
  const apiKey = process.env.BREVO_API_KEY;
  if (!apiKey) throw new Error("BREVO_API_KEY must be configured before sending email.");
  return apiKey;
}