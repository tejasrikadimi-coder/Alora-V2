import { BrevoClient } from "@getbrevo/brevo";

let brevoClientInstance = null;

export function getBrevoApiKey() {
  const apiKey = process.env.BREVO_API_KEY?.trim();
  if (!apiKey) {
    throw new Error("BREVO_API_KEY must be configured before sending email.");
  }
  return apiKey;
}

export function getBrevoSender() {
  const email = (
    process.env.BREVO_SENDER_EMAIL ||
    process.env.SENDER_EMAIL ||
    ""
  ).trim();
  const name = (
    process.env.BREVO_SENDER_NAME ||
    process.env.SENDER_NAME ||
    "Alora Jewelry"
  ).trim();
  return { email, name };
}

export function isBrevoConfigured() {
  return Boolean(process.env.BREVO_API_KEY?.trim() && getBrevoSender().email);
}

export function getBrevoClient() {
  const apiKey = getBrevoApiKey();
  if (!brevoClientInstance) {
    brevoClientInstance = new BrevoClient({ apiKey });
  }
  return brevoClientInstance;
}
