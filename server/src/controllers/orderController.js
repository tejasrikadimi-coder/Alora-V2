import crypto from "node:crypto";
import { prisma } from "../config/db.js";
import ApiError from "../utils/ApiError.js";
import asyncHandler from "../utils/asyncHandler.js";
import { sendOrderConfirmationEmail, sendOrderStatusUpdateEmail } from "../services/emailService.js";
import { notImplemented } from "./controllerHelpers.js";

const FREE_SHIPPING_THRESHOLD = 999;
const STANDARD_SHIPPING_FEE = 99;
const ORDER_CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const CANCELLABLE_STATUSES = ["PLACED", "CONFIRMED"];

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
      "All shipping fields (name, phone, address line 1, city, state, pincode) are required."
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

async function fetchUserReviewMap(userId, orders) {
  const productIds = [
    ...new Set(
      orders
        .flatMap((order) => (order.items || []).map((item) => item.productId))
        .filter(Boolean)
    ),
  ];

  if (productIds.length === 0) return new Map();

  const reviews = await prisma.review.findMany({
    where: {
      userId,
      productId: { in: productIds },
    },
    select: {
      id: true,
      productId: true,
      rating: true,
      comment: true,
      createdAt: true,
    },
  });

  return new Map(reviews.map((review) => [review.productId, review]));
}

function formatOrder(order, reviewMap = new Map()) {
  return {
    id: order.id,
    orderNumber: order.orderNumber,
    status: order.status,
    subtotal: Number(order.subtotal),
    shippingFee: Number(order.shippingFee),
    taxAmount: Number(order.taxAmount),
    totalAmount: Number(order.totalAmount),
    shippingAddress: {
      name: order.shippingName,
      phone: order.shippingPhone,
      line1: order.shippingLine1,
      line2: order.shippingLine2,
      city: order.shippingCity,
      state: order.shippingState,
      pincode: order.shippingPincode,
    },
    notes: order.notes,
    items: (order.items || []).map((item) => ({
      id: item.id,
      productId: item.productId,
      quantity: item.quantity,
      unitPrice: Number(item.unitPrice),
      totalPrice: Number(item.totalPrice),
      product: item.product || null,
      userReview: reviewMap.get(item.productId) || null,
    })),
    payment: order.payment
      ? {
          id: order.payment.id,
          provider: order.payment.provider,
          method: order.payment.method,
          status: order.payment.status,
          amount: Number(order.payment.amount),
          currency: order.payment.currency,
          paidAt: order.payment.paidAt,
        }
      : null,
    createdAt: order.createdAt,
    updatedAt: order.updatedAt,
  };
}

// POST /api/orders
export const createOrder = asyncHandler(async (req, res) => {
  const userId = req.user.id;
  const paymentMethod = String(req.body.paymentMethod || "COD").toUpperCase();

  if (paymentMethod !== "COD") {
    throw new ApiError(400, "Only COD orders are supported on this checkout endpoint.");
  }

  const shipping = extractShippingDetails(req.body);

  for (let attempt = 0; attempt < 3; attempt += 1) {
    const orderNumber = generateOrderNumber();

    try {
      const createdOrder = await prisma.$transaction(
        async (tx) => {
          const cartItems = await tx.cartItem.findMany({
            where: { userId },
            orderBy: { createdAt: "asc" },
            include: {
              product: {
                select: {
                  id: true,
                  name: true,
                  slug: true,
                  price: true,
                  stock: true,
                  imageUrl: true,
                  isActive: true,
                },
              },
            },
          });

          if (cartItems.length === 0) {
            throw new ApiError(400, "Cannot place order with an empty cart.");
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

            if (item.quantity < 1) {
              throw new ApiError(400, `Invalid quantity for "${item.product.name}".`);
            }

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

          const order = await tx.order.create({
            data: {
              orderNumber,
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
                  provider: "COD",
                  method: "COD",
                  status: "PENDING",
                  amount: totalAmount,
                  currency: "INR",
                },
              },
            },
            include: {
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
              user: { select: { id: true, name: true, email: true } },
            },
          });

          await tx.cartItem.deleteMany({
            where: { userId },
          });

          return order;
        },
        {
          maxWait: 10000,
          timeout: 15000,
        }
      );

      sendOrderConfirmationEmail(createdOrder, createdOrder.user).catch(() => {});

      return res.status(201).json({
        success: true,
        message: "Order placed successfully",
        data: {
          order: formatOrder(createdOrder),
        },
      });
    } catch (err) {
      if (err?.code === "P2002" && attempt < 2) {
        continue;
      }
      throw err;
    }
  }
});

// GET /api/orders & GET /api/orders/my
export const listOrders = asyncHandler(async (req, res) => {
  const orders = await prisma.order.findMany({
    where: { userId: req.user.id },
    orderBy: { createdAt: "desc" },
    include: {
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
    },
  });

  const reviewMap = await fetchUserReviewMap(req.user.id, orders);

  res.status(200).json({
    success: true,
    message: "Orders fetched successfully",
    data: {
      orders: orders.map((order) => formatOrder(order, reviewMap)),
    },
  });
});

// GET /api/orders/:id
export const getOrder = asyncHandler(async (req, res) => {
  const idOrCode = req.params.id?.trim();

  const order = await prisma.order.findFirst({
    where: {
      userId: req.user.id,
      OR: [{ id: idOrCode }, { orderNumber: idOrCode.toUpperCase() }],
    },
    include: {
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
    },
  });

  if (!order) {
    throw new ApiError(404, "Order not found.");
  }

  const reviewMap = await fetchUserReviewMap(req.user.id, [order]);

  res.status(200).json({
    success: true,
    message: "Order fetched successfully",
    data: {
      order: formatOrder(order, reviewMap),
    },
  });
});

// PATCH /api/orders/:id/cancel
export const cancelOrder = asyncHandler(async (req, res) => {
  const userId = req.user.id;
  const idOrCode = req.params.id?.trim();
  const reason = typeof req.body?.reason === "string" ? req.body.reason.trim() : "";

  if (!idOrCode) {
    throw new ApiError(400, "Order ID or order number is required.");
  }

  const existingOrder = await prisma.order.findFirst({
    where: {
      userId,
      OR: [{ id: idOrCode }, { orderNumber: idOrCode.toUpperCase() }],
    },
    include: {
      items: true,
      payment: true,
    },
  });

  if (!existingOrder) {
    throw new ApiError(404, "Order not found.");
  }

  if (!CANCELLABLE_STATUSES.includes(existingOrder.status)) {
    throw new ApiError(
      409,
      `Order with status "${existingOrder.status}" cannot be cancelled.`
    );
  }

  const shouldRestoreStock =
    !existingOrder.payment ||
    existingOrder.payment.provider === "COD" ||
    existingOrder.payment.status === "PAID";

  const refundRequired = existingOrder.payment?.status === "PAID";

  const noteParts = [existingOrder.notes].filter(Boolean);
  if (reason) noteParts.push(`Cancelled by customer: ${reason}`);
  if (refundRequired) noteParts.push("Refund pending (manual initiation required)");
  const updatedNotes = noteParts.length > 0 ? noteParts.join(" | ") : null;

  const cancelledOrder = await prisma.$transaction(
    async (tx) => {
      const claim = await tx.order.updateMany({
        where: {
          id: existingOrder.id,
          userId,
          status: { in: CANCELLABLE_STATUSES },
        },
        data: {
          status: "CANCELLED",
          notes: updatedNotes,
        },
      });

      if (claim.count === 0) {
        throw new ApiError(409, "Order has already been cancelled or moved past cancellation.");
      }

      if (shouldRestoreStock) {
        for (const item of existingOrder.items) {
          await tx.product.update({
            where: { id: item.productId },
            data: {
              stock: { increment: item.quantity },
            },
          });
        }
      }

      return tx.order.findUnique({
        where: { id: existingOrder.id },
        include: {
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
          user: { select: { id: true, name: true, email: true } },
        },
      });
    },
    {
      maxWait: 10000,
      timeout: 15000,
    }
  );

  sendOrderStatusUpdateEmail(
    cancelledOrder,
    cancelledOrder.user,
    existingOrder.status,
    "CANCELLED",
    { reason }
  ).catch(() => {});

  return res.status(200).json({
    success: true,
    message: refundRequired
      ? "Order cancelled and stock restored. Refund is pending manual initiation."
      : shouldRestoreStock
        ? "Order cancelled and stock restored successfully."
        : "Order cancelled successfully.",
    data: {
      order: formatOrder(cancelledOrder),
      stockRestored: shouldRestoreStock,
      refundRequired,
    },
  });
});

export const updateOrderStatus = notImplemented("Order status updates");