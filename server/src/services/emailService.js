import { getBrevoApiKey } from "../config/brevo.js";

export async function sendTransactionalEmail() {
  getBrevoApiKey();
  throw new Error("Brevo email delivery has not been implemented.");
}
