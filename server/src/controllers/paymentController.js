import crypto from "node:crypto";
import { z } from "zod";
import { prisma } from "../config/db.js";
import { sendOrderConfirmationEmail } from "../services/emailService.js";
import { getRazorpayClient } from "../config/razorpay.js";
import ApiError from "../utils/ApiError.js";
import asyncHandler from "../utils/asyncHandler.js";

const FREE_SHIPPING_THRESHOLD = 999;
const STANDARD_SHIPPING_FEE = 99;
const ORDER_CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

function generateOrderNumber() {
  const bytes = crypto.randomBytes(4);
  let suffix = "";
  for (let i = 0; i < 4; i += 1) {
    suffix += ORDER_CODE_CHARS[bytes[i] % ORDER_CODE_CHARS.length];
  }
  return `ALR-${suffix}`;
}

function extractShippingDetails(body) {
  const addr = body.shippingAddress || body;

  const shippingName = (body.shippingName ?? addr.fullName ?? addr.name ?? "").trim();
  const shippingPhone = (body.shippingPhone ?? addr.phone ?? "").trim();
  const shippingLine1 = (
    body.shippingLine1 ??
    addr.addressLine1 ??
    addr.line1 ??
    addr.address ??
    ""
  ).trim();
  const shippingLine2 = (
    body.shippingLine2 ??
    addr.addressLine2 ??
    addr.line2 ??
    ""
  ).trim();
  const shippingCity = (body.shippingCity ?? addr.city ?? "").trim();
  const shippingState = (body.shippingState ?? addr.state ?? "").trim();
  const shippingPincode = String(
    body.shippingPincode ?? addr.pincode ?? addr.postalCode ?? ""
  ).trim();
  const notes = (body.notes ?? "").trim();

  if (
    !shippingName ||
    !shippingPhone ||
    !shippingLine1 ||
    !shippingCity ||
    !shippingState ||
    !shippingPincode
  ) {
    throw new ApiError(
      400,
      "Either orderId or all shipping fields (name, phone, address line 1, city, state, pincode) are required."
    );
  }

  if (!/^\d{6}$/.test(shippingPincode)) {
    throw new ApiError(400, "Shipping pincode must be a valid 6-digit number.");
  }

  return {
    shippingName,
    shippingPhone,
    shippingLine1,
    shippingLine2: shippingLine2 || null,
    shippingCity,
    shippingState,
    shippingPincode,
    notes: notes || null,
  };
}

function mapPaymentMethod(rawMethod) {
  switch (String(rawMethod || "").toLowerCase()) {
    case "card":
      return "CARD";
    case "netbanking":
      return "NETBANKING";
    case "wallet":
      return "WALLET";
    case "upi":
    default:
      return "UPI";
  }
}

function appendOrderNote(existingNote, addition) {
  return existingNote ? `${existingNote} | ${addition}` : addition;
}

function verifyHmacSignature(razorpayOrderId, razorpayPaymentId, receivedSignature) {
  const secret = process.env.RAZORPAY_KEY_SECRET?.trim();
  if (!secret) {
    throw new ApiError(500, "Razorpay secret key is not configured on the server.");
  }

  const payload = `${razorpayOrderId}|${razorpayPaymentId}`;
  const expectedSignature = crypto
    .createHmac("sha256", secret)
    .update(payload)
    .digest("hex");

  const expectedBuf = Buffer.from(expectedSignature, "utf8");
  const receivedBuf = Buffer.from(receivedSignature, "utf8");

  if (expectedBuf.length !== receivedBuf.length) {
    return false;
  }

  return crypto.timingSafeEqual(expectedBuf, receivedBuf);
}

function verifyWebhookSignature(rawBody, receivedSignature) {
  const secret = process.env.RAZORPAY_WEBHOOK_SECRET?.trim();
  if (!secret) {
    throw new ApiError(500, "RAZORPAY_WEBHOOK_SECRET is not configured on the server.");
  }

  if (!receivedSignature || typeof receivedSignature !== "string") {
    return false;
  }

  const expectedSignature = crypto
    .createHmac("sha256", secret)
    .update(rawBody)
    .digest("hex");

  const expectedBuf = Buffer.from(expectedSignature, "utf8");
  const receivedBuf = Buffer.from(receivedSignature.trim(), "utf8");

  if (expectedBuf.length !== receivedBuf.length) {
    return false;
  }

  return crypto.timingSafeEqual(expectedBuf, receivedBuf);
}

const verifyPaymentSchema = z.object({
  orderId: z.string().trim().min(1).optional(),
  razorpay_order_id: z.string().trim().min(1, "razorpay_order_id is required."),
  razorpay_payment_id: z.string().trim().min(1, "razorpay_payment_id is required."),
  razorpay_signature: z.string().trim().min(1, "razorpay_signature is required."),
  method: z.string().trim().optional(),
});

const orderInclude = {
  items: {
    include: {
      product: {
        select: {
          id: true,
          name: true,
          slug: true,
          imageUrl: true,
        },
      },
    },
  },
  payment: true,
};

// POST /api/payments/razorpay/order
export const createRazorpayOrder = asyncHandler(async (req, res) => {
  const userId = req.user.id;
  const requestedOrderId = req.body?.orderId?.trim();
  let order = null;

  if (requestedOrderId) {
    order = await prisma.order.findUnique({
      where: { id: requestedOrderId },
      include: { payment: true },
    });

    if (!order) {
      throw new ApiError(404, "Order not found.");
    }

    if (order.userId !== userId) {
      throw new ApiError(403, "You are not authorized to pay for this order.");
    }

    if (
      order.payment?.status === "PAID" ||
      order.status === "CANCELLED" ||
      order.status === "DELIVERED"
    ) {
      throw new ApiError(409, `Cannot initiate payment for an order with status ${order.status}.`);
    }
  } else {
    const shipping = extractShippingDetails(req.body || {});

    const cartItems = await prisma.cartItem.findMany({
      where: { userId },
      orderBy: { createdAt: "asc" },
      include: {
        product: {
          select: {
            id: true,
            name: true,
            price: true,
            stock: true,
            isActive: true,
          },
        },
      },
    });

    if (cartItems.length === 0) {
      throw new ApiError(400, "Cannot initiate payment with an empty cart.");
    }

    let subtotal = 0;
    const orderItemsData = [];

    for (const item of cartItems) {
      if (!item.product || !item.product.isActive) {
        throw new ApiError(
          400,
          `Product "${item.product?.name || item.productId}" is no longer available.`
        );
      }
      if (item.product.stock < item.quantity) {
        throw new ApiError(
          400,
          `Insufficient stock for "${item.product.name}". Only ${item.product.stock} left.`
        );
      }

      const unitPrice = Number(item.product.price);
      const totalPrice = Number((unitPrice * item.quantity).toFixed(2));
      subtotal += totalPrice;

      orderItemsData.push({
        productId: item.productId,
        quantity: item.quantity,
        unitPrice,
        totalPrice,
      });
    }

    subtotal = Number(subtotal.toFixed(2));
    const shippingFee = subtotal > FREE_SHIPPING_THRESHOLD ? 0 : STANDARD_SHIPPING_FEE;
    const taxAmount = 0;
    const totalAmount = Number((subtotal + shippingFee + taxAmount).toFixed(2));

    for (let attempt = 0; attempt < 3; attempt += 1) {
      try {
        order = await prisma.order.create({
          data: {
            orderNumber: generateOrderNumber(),
            userId,
            status: "PLACED",
            subtotal,
            shippingFee,
            taxAmount,
            totalAmount,
            ...shipping,
            items: {
              create: orderItemsData,
            },
            payment: {
              create: {
                provider: "RAZORPAY",
                method: "UPI",
                status: "PENDING",
                amount: totalAmount,
                currency: "INR",
              },
            },
          },
          include: { payment: true },
        });
        break;
      } catch (err) {
        if (err?.code === "P2002" && attempt < 2) continue;
        throw err;
      }
    }
  }

  const amountInPaise = Math.round(Number(order.totalAmount) * 100);
  if (!Number.isFinite(amountInPaise) || amountInPaise < 100) {
    throw new ApiError(400, "Order amount must be at least ₹1.00 to create a Razorpay order.");
  }

  const razorpay = getRazorpayClient();
  let rpOrder;
  try {
    rpOrder = await razorpay.orders.create({
      amount: amountInPaise,
      currency: "INR",
      receipt: order.orderNumber || `rcpt_${order.id.slice(0, 30)}`,
      notes: {
        orderId: order.id,
        orderNumber: order.orderNumber,
        userId,
      },
    });
  } catch (rpErr) {
    if (!requestedOrderId && order?.id) {
      await prisma.order.delete({ where: { id: order.id } }).catch(() => {});
    }
    const rpMessage =
      rpErr?.error?.description ||
      rpErr?.message ||
      "Failed to create Razorpay order.";
    throw new ApiError(502, `Razorpay gateway error: ${rpMessage}`);
  }

  await prisma.payment.upsert({
    where: { orderId: order.id },
    update: {
      provider: "RAZORPAY",
      status: "PENDING",
      amount: order.totalAmount,
      currency: "INR",
      providerOrderId: rpOrder.id,
    },
    create: {
      orderId: order.id,
      provider: "RAZORPAY",
      method: "UPI",
      status: "PENDING",
      amount: order.totalAmount,
      currency: "INR",
      providerOrderId: rpOrder.id,
    },
  });

  return res.status(201).json({
    success: true,
    message: "Razorpay order created successfully.",
    data: {
      orderId: order.id,
      orderNumber: order.orderNumber,
      razorpayOrderId: rpOrder.id,
      amount: rpOrder.amount,
      currency: rpOrder.currency,
      keyId: process.env.RAZORPAY_KEY_ID?.trim(),
    },
  });
});

// POST /api/payments/razorpay/verify
export const verifyRazorpayPayment = asyncHandler(async (req, res) => {
  const parsed = verifyPaymentSchema.safeParse(req.body);
  if (!parsed.success) {
    const message = parsed.error.issues.map((i) => i.message).join(", ");
    throw new ApiError(400, message);
  }

  const { orderId, razorpay_order_id, razorpay_payment_id, razorpay_signature, method } =
    parsed.data;

  const order = orderId
    ? await prisma.order.findUnique({
        where: { id: orderId },
        include: { items: true, payment: true },
      })
    : await prisma.order.findFirst({
        where: { payment: { providerOrderId: razorpay_order_id } },
        include: { items: true, payment: true },
      });

  if (!order) {
    throw new ApiError(404, "Order not found for payment verification.");
  }

  if (order.userId !== req.user.id) {
    throw new ApiError(403, "You are not authorized to verify payment for this order.");
  }

  if (order.payment?.status === "PAID") {
    return res.status(200).json({
      success: true,
      message: "Payment already verified and order finalized.",
      data: { order },
    });
  }

  if (order.payment?.providerOrderId && order.payment.providerOrderId !== razorpay_order_id) {
    throw new ApiError(400, "Razorpay order ID does not match this order.");
  }

  const isValidSignature = verifyHmacSignature(
    razorpay_order_id,
    razorpay_payment_id,
    razorpay_signature
  );

  if (!isValidSignature) {
    throw new ApiError(400, "Payment verification failed: invalid Razorpay signature.");
  }

  const shouldDeductStock = !order.payment || order.payment.provider === "RAZORPAY";

  const result = await prisma.$transaction(
    async (tx) => {
      if (order.payment) {
        const claim = await tx.payment.updateMany({
          where: {
            orderId: order.id,
            status: { not: "PAID" },
          },
          data: {
            provider: "RAZORPAY",
            method: mapPaymentMethod(method),
            status: "PAID",
            providerOrderId: razorpay_order_id,
            transactionId: razorpay_payment_id,
            paidAt: new Date(),
          },
        });

        if (claim.count === 0) {
          const alreadyFinalized = await tx.order.findUnique({
            where: { id: order.id },
            include: orderInclude,
          });
          return { alreadyPaid: true, order: alreadyFinalized };
        }
      } else {
        await tx.payment.create({
          data: {
            orderId: order.id,
            provider: "RAZORPAY",
            method: mapPaymentMethod(method),
            status: "PAID",
            amount: order.totalAmount,
            currency: "INR",
            providerOrderId: razorpay_order_id,
            transactionId: razorpay_payment_id,
            paidAt: new Date(),
          },
        });
      }

      if (shouldDeductStock) {
        for (const item of order.items) {
          const stockResult = await tx.product.updateMany({
            where: {
              id: item.productId,
              isActive: true,
              stock: { gte: item.quantity },
            },
            data: {
              stock: { decrement: item.quantity },
            },
          });

          if (stockResult.count === 0) {
            throw new ApiError(
              409,
              `Insufficient stock to finalize product ${item.productId}.`
            );
          }
        }
      }

      const updatedOrder = await tx.order.update({
        where: { id: order.id },
        data: { status: "CONFIRMED" },
        include: orderInclude,
      });

      await tx.cartItem.deleteMany({
        where: { userId: req.user.id },
      });

      return { alreadyPaid: false, order: updatedOrder };
    },
    {
      maxWait: 10000,
      timeout: 15000,
    }
  );

  if (!result.alreadyPaid) {
    prisma.user
      .findUnique({
        where: { id: req.user.id },
        select: { id: true, name: true, email: true },
      })
      .then((customer) => sendOrderConfirmationEmail(result.order, customer))
      .catch(() => {});
  }

  return res.status(200).json({
    success: true,
    message: result.alreadyPaid
      ? "Payment already verified and order finalized."
      : "Payment verified and order finalized successfully.",
    data: { order: result.order },
  });
});

// POST /api/payments/webhook
export const handleRazorpayWebhook = asyncHandler(async (req, res) => {
  if (!Buffer.isBuffer(req.body)) {
    throw new ApiError(
      400,
      "Webhook requires a raw JSON body. Ensure express.raw() is mounted before express.json()."
    );
  }

  const signature = req.get("x-razorpay-signature");
  const isValid = verifyWebhookSignature(req.body, signature);

  if (!isValid) {
    throw new ApiError(400, "Invalid Razorpay webhook signature.");
  }

  let eventPayload;
  try {
    eventPayload = JSON.parse(req.body.toString("utf8"));
  } catch {
    throw new ApiError(400, "Malformed JSON payload in webhook.");
  }

  const event = eventPayload?.event;
  const paymentEntity = eventPayload?.payload?.payment?.entity;

  if (event !== "payment.captured" && event !== "payment.failed") {
    return res.status(200).json({
      received: true,
      ignored: true,
      event: event || "unknown",
    });
  }

  const razorpayOrderId = paymentEntity?.order_id;
  const razorpayPaymentId = paymentEntity?.id;

  if (!razorpayOrderId) {
    return res.status(200).json({
      received: true,
      ignored: true,
      reason: "Missing payment entity order_id.",
    });
  }

  const payment = await prisma.payment.findFirst({
    where: { providerOrderId: razorpayOrderId },
    include: {
      order: {
        include: { items: true },
      },
    },
  });

  if (!payment || !payment.order) {
    return res.status(200).json({
      received: true,
      ignored: true,
      reason: "No matching payment record for providerOrderId.",
    });
  }

  if (event === "payment.captured") {
    const expectedPaise = Math.round(Number(payment.amount) * 100);
    if (
      Number.isFinite(paymentEntity.amount) &&
      paymentEntity.amount !== expectedPaise
    ) {
      await prisma.order.update({
        where: { id: payment.orderId },
        data: {
          notes: appendOrderNote(
            payment.order.notes,
            `[ACTION REQUIRED] Webhook amount mismatch: expected ${expectedPaise} paise, got ${paymentEntity.amount} paise (${razorpayPaymentId || "no-id"}).`
          ),
        },
      });

      return res.status(200).json({
        received: true,
        flagged: true,
        reason: "Captured amount mismatch; flagged for manual review.",
      });
    }

    const outcome = await prisma.$transaction(
      async (tx) => {
        const claim = await tx.payment.updateMany({
          where: {
            id: payment.id,
            status: { not: "PAID" },
          },
          data: {
            provider: "RAZORPAY",
            method: mapPaymentMethod(paymentEntity.method),
            status: "PAID",
            transactionId: razorpayPaymentId || payment.transactionId,
            paidAt: new Date(),
          },
        });

        if (claim.count === 0) {
          return { action: "already_paid" };
        }

        const currentOrder = await tx.order.findUnique({
          where: { id: payment.orderId },
          include: { items: true },
        });

        if (currentOrder.status === "CANCELLED") {
          await tx.order.update({
            where: { id: currentOrder.id },
            data: {
              notes: appendOrderNote(
                currentOrder.notes,
                `[ACTION REQUIRED] Payment ${razorpayPaymentId || ""} captured after cancellation; manual refund needed.`
              ),
            },
          });
          return { action: "captured_after_cancel" };
        }

        const shortageItems = [];
        for (const item of currentOrder.items) {
          const stockResult = await tx.product.updateMany({
            where: {
              id: item.productId,
              stock: { gte: item.quantity },
            },
            data: {
              stock: { decrement: item.quantity },
            },
          });

          if (stockResult.count === 0) {
            shortageItems.push(item.productId);
          }
        }

        if (shortageItems.length > 0) {
          await tx.order.update({
            where: { id: currentOrder.id },
            data: {
              notes: appendOrderNote(
                currentOrder.notes,
                `[ACTION REQUIRED] Payment captured (${razorpayPaymentId || ""}), insufficient stock for: ${shortageItems.join(", ")}. Manual review/refund needed.`
              ),
            },
          });
          return { action: "captured_stock_shortage", shortageItems };
        }

        await tx.order.update({
          where: { id: currentOrder.id },
          data: {
            status: currentOrder.status === "PLACED" ? "CONFIRMED" : currentOrder.status,
          },
        });

        await tx.cartItem.deleteMany({
          where: { userId: currentOrder.userId },
        });

        return { action: "confirmed" };
      },
      {
        maxWait: 10000,
        timeout: 15000,
      }
    );

    if (outcome?.action === "confirmed") {
      prisma.order
        .findUnique({
          where: { id: payment.orderId },
          include: {
            user: { select: { id: true, name: true, email: true } },
            items: {
              include: {
                product: { select: { id: true, name: true, slug: true, imageUrl: true } },
              },
            },
            payment: true,
          },
        })
        .then((fullOrder) =>
          fullOrder ? sendOrderConfirmationEmail(fullOrder, fullOrder.user) : null
        )
        .catch(() => {});
    }

    return res.status(200).json({
      received: true,
      event,
      orderNumber: payment.order.orderNumber,
      ...outcome,
    });
  }

  const failResult = await prisma.payment.updateMany({
    where: {
      id: payment.id,
      status: { notIn: ["PAID", "REFUNDED"] },
    },
    data: {
      status: "FAILED",
      ...(razorpayPaymentId ? { transactionId: razorpayPaymentId } : {}),
    },
  });

  if (failResult.count > 0 && paymentEntity.error_description) {
    await prisma.order.update({
      where: { id: payment.orderId },
      data: {
        notes: appendOrderNote(
          payment.order.notes,
          `Payment failed (${razorpayPaymentId || "unknown"}): ${paymentEntity.error_description}`
        ),
      },
    });
  }

  return res.status(200).json({
    received: true,
    event,
    orderNumber: payment.order.orderNumber,
    action: failResult.count > 0 ? "marked_failed" : "ignored_already_finalized",
  });
});

export const createPaymentOrder = createRazorpayOrder;
export const verifyPayment = verifyRazorpayPayment;