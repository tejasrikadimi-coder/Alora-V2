import { getBrevoClient, getBrevoSender, isBrevoConfigured } from "../config/brevo.js";

const STATUS_META = {
  PLACED: {
    label: "Order Placed",
    subject: "Order Received",
    headline: "We have received your order.",
    detail: "Our team is reviewing your order details and will confirm it shortly.",
  },
  CONFIRMED: {
    label: "Confirmed",
    subject: "Order Confirmed",
    headline: "Your order is confirmed.",
    detail: "We have locked in your items and queued them for our artisans.",
  },
  CRAFTING: {
    label: "Crafting",
    subject: "Being Handcrafted",
    headline: "Your jewelry is being crafted.",
    detail: "Our artisans are preparing and quality-checking your pieces.",
  },
  SHIPPED: {
    label: "Shipped",
    subject: "Order Shipped",
    headline: "Your order is on the way.",
    detail: "Your package has been handed over to our courier partner.",
  },
  OUT_FOR_DELIVERY: {
    label: "Out for Delivery",
    subject: "Out for Delivery",
    headline: "Your order is out for delivery.",
    detail: "Please keep your phone handy—our delivery partner will arrive soon.",
  },
  DELIVERED: {
    label: "Delivered",
    subject: "Order Delivered",
    headline: "Your order has been delivered.",
    detail: "Thank you for shopping with Alora Jewelry. We hope you love your pieces.",
  },
  CANCELLED: {
    label: "Cancelled",
    subject: "Order Cancelled",
    headline: "Your order has been cancelled.",
    detail: "If your order was prepaid, our team will process any applicable refund.",
  },
};

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function formatINR(amount) {
  return `₹${Number(amount || 0).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function buildLayout({ title, greetingName, bodyHtml, orderNumber }) {
  const clientOrigin = (process.env.CLIENT_ORIGIN || "http://localhost:5173").replace(/\/+$/, "");
  const trackUrl = orderNumber ? `${clientOrigin}/orders/${encodeURIComponent(orderNumber)}` : clientOrigin;

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(title)}</title>
</head>
<body style="margin:0;padding:0;background:#f7f4ef;font-family:Arial,Helvetica,sans-serif;color:#222222;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="padding:24px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:600px;background:#ffffff;border:1px solid #e7dfd2;border-radius:8px;overflow:hidden;">
          <tr>
            <td style="background:#1c1917;padding:20px 28px;">
              <span style="font-size:20px;letter-spacing:2px;color:#d4af37;font-weight:bold;">ALORA</span>
            </td>
          </tr>
          <tr>
            <td style="padding:28px;">
              <p style="margin:0 0 12px;font-size:15px;">Hi ${escapeHtml(greetingName || "there")},</p>
              ${bodyHtml}
              <div style="margin-top:24px;">
                <a href="${escapeHtml(trackUrl)}" style="display:inline-block;background:#1c1917;color:#ffffff;text-decoration:none;padding:10px 20px;border-radius:4px;font-size:14px;">View order</a>
              </div>
            </td>
          </tr>
          <tr>
            <td style="background:#faf8f4;padding:16px 28px;border-top:1px solid #e7dfd2;font-size:12px;color:#666666;">
              Alora Jewelry &middot; This is a transactional update for your order.
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

function renderItemsRows(items = []) {
  return items
    .map((item) => {
      const name = item.product?.name || item.productName || "Jewelry item";
      return `<tr>
        <td style="padding:8px 0;border-bottom:1px solid #eee;">${escapeHtml(name)} &times; ${Number(item.quantity || 1)}</td>
        <td align="right" style="padding:8px 0;border-bottom:1px solid #eee;">${formatINR(item.totalPrice)}</td>
      </tr>`;
    })
    .join("");
}

export async function sendTransactionalEmail({
  toEmail,
  toName,
  subject,
  htmlContent,
  textContent,
  throwOnError = false,
}) {
  if (!toEmail) {
    return { sent: false, skipped: true, reason: "MISSING_RECIPIENT" };
  }

  if (!isBrevoConfigured()) {
    const reason = !process.env.BREVO_API_KEY?.trim()
      ? "BREVO_API_KEY not configured"
      : "BREVO_SENDER_EMAIL not configured";
    console.warn(`[emailService] Skipped "${subject}" to ${toEmail}: ${reason}.`);
    return { sent: false, skipped: true, reason };
  }

  try {
    const client = getBrevoClient();
    const sender = getBrevoSender();
    const response = await client.transactionalEmails.sendTransacEmail({
      sender,
      to: [{ email: toEmail, name: toName || toEmail }],
      subject,
      htmlContent,
      textContent,
    });
    return {
      sent: true,
      messageId: response?.messageId || response?.body?.messageId || null,
    };
  } catch (err) {
    console.error(`[emailService] Failed to send "${subject}" to ${toEmail}:`, err?.message || err);
    if (throwOnError) throw err;
    return { sent: false, skipped: false, error: err?.message || "Email delivery failed" };
  }
}

export async function sendOrderConfirmationEmail(order, customer) {
  const recipientEmail = customer?.email || order?.user?.email;
  const recipientName = customer?.name || order?.user?.name || order?.shippingName;
  const orderNumber = order?.orderNumber || order?.id;
  const paymentMethod = order?.payment?.method || "COD";
  const paymentStatus = order?.payment?.status || "PENDING";
  const meta = STATUS_META[order?.status] || STATUS_META.PLACED;

  const addressParts = [
    order?.shippingLine1,
    order?.shippingLine2,
    `${order?.shippingCity || ""}, ${order?.shippingState || ""} - ${order?.shippingPincode || ""}`.trim(),
  ].filter(Boolean);

  const bodyHtml = `
    <h2 style="margin:0 0 8px;font-size:20px;color:#1c1917;">${escapeHtml(meta.headline)}</h2>
    <p style="margin:0 0 18px;font-size:14px;line-height:1.5;color:#444444;">
      Order <strong>${escapeHtml(orderNumber)}</strong> &middot; Payment: ${escapeHtml(paymentMethod)} (${escapeHtml(paymentStatus)})
    </p>
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="font-size:14px;border-collapse:collapse;">
      ${renderItemsRows(order?.items)}
      <tr>
        <td style="padding:8px 0;color:#555555;">Subtotal</td>
        <td align="right" style="padding:8px 0;">${formatINR(order?.subtotal)}</td>
      </tr>
      <tr>
        <td style="padding:8px 0;color:#555555;">Shipping</td>
        <td align="right" style="padding:8px 0;">${Number(order?.shippingFee || 0) === 0 ? "Free" : formatINR(order?.shippingFee)}</td>
      </tr>
      <tr>
        <td style="padding:10px 0;font-weight:bold;border-top:2px solid #1c1917;">Total</td>
        <td align="right" style="padding:10px 0;font-weight:bold;border-top:2px solid #1c1917;">${formatINR(order?.totalAmount)}</td>
      </tr>
    </table>
    <p style="margin:18px 0 4px;font-size:13px;font-weight:bold;color:#1c1917;">Shipping address</p>
    <p style="margin:0;font-size:13px;line-height:1.5;color:#555555;">
      ${escapeHtml(order?.shippingName)}<br />
      ${addressParts.map(escapeHtml).join("<br />")}<br />
      Phone: ${escapeHtml(order?.shippingPhone)}
    </p>`;

  const textContent = `Hi ${recipientName || "there"}, your Alora order ${orderNumber} is received (${meta.label}). Total: ${formatINR(order?.totalAmount)}. Payment: ${paymentMethod} (${paymentStatus}).`;

  return sendTransactionalEmail({
    toEmail: recipientEmail,
    toName: recipientName,
    subject: `Alora Order Confirmation - ${orderNumber}`,
    htmlContent: buildLayout({
      title: `Order Confirmation - ${orderNumber}`,
      greetingName: recipientName,
      bodyHtml,
      orderNumber,
    }),
    textContent,
  });
}

export async function sendOrderStatusUpdateEmail(
  order,
  customer,
  previousStatus,
  nextStatus,
  { note, trackingNumber, reason } = {}
) {
  const recipientEmail = customer?.email || order?.user?.email;
  const recipientName = customer?.name || order?.user?.name || order?.shippingName;
  const orderNumber = order?.orderNumber || order?.id;
  const meta = STATUS_META[nextStatus] || {
    label: nextStatus,
    subject: `Order Update (${nextStatus})`,
    headline: `Your order status is now ${nextStatus}.`,
    detail: "Log in to your account to view the latest details.",
  };

  const extraLines = [];
  if (trackingNumber) {
    extraLines.push(`<p style="margin:8px 0 0;font-size:14px;"><strong>Tracking number:</strong> ${escapeHtml(trackingNumber)}</p>`);
  }
  if (note) {
    extraLines.push(`<p style="margin:8px 0 0;font-size:14px;"><strong>Update note:</strong> ${escapeHtml(note)}</p>`);
  }
  if (reason && nextStatus === "CANCELLED") {
    extraLines.push(`<p style="margin:8px 0 0;font-size:14px;"><strong>Reason:</strong> ${escapeHtml(reason)}</p>`);
  }

  const bodyHtml = `
    <h2 style="margin:0 0 8px;font-size:20px;color:#1c1917;">${escapeHtml(meta.headline)}</h2>
    <p style="margin:0 0 14px;font-size:14px;line-height:1.5;color:#444444;">
      Order <strong>${escapeHtml(orderNumber)}</strong> moved from <strong>${escapeHtml(STATUS_META[previousStatus]?.label || previousStatus)}</strong> to <strong>${escapeHtml(meta.label)}</strong>.
    </p>
    <p style="margin:0 0 12px;font-size:14px;line-height:1.5;color:#444444;">${escapeHtml(meta.detail)}</p>
    ${extraLines.join("")}
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin-top:16px;font-size:14px;border-collapse:collapse;">
      ${renderItemsRows(order?.items)}
      <tr>
        <td style="padding:10px 0;font-weight:bold;">Order Total</td>
        <td align="right" style="padding:10px 0;font-weight:bold;">${formatINR(order?.totalAmount)}</td>
      </tr>
    </table>`;

  const textParts = [
    `Hi ${recipientName || "there"},`,
    `your Alora order ${orderNumber} status updated from ${previousStatus} to ${meta.label}.`,
    meta.detail,
    trackingNumber ? `Tracking number: ${trackingNumber}.` : "",
    note ? `Note: ${note}.` : "",
  ].filter(Boolean);

  return sendTransactionalEmail({
    toEmail: recipientEmail,
    toName: recipientName,
    subject: `Alora ${meta.subject} - ${orderNumber}`,
    htmlContent: buildLayout({
      title: `${meta.subject} - ${orderNumber}`,
      greetingName: recipientName,
      bodyHtml,
      orderNumber,
    }),
    textContent: textParts.join(" "),
  });
}
