import { z } from "zod";
import { prisma } from "../config/db.js";
import { sendOrderStatusUpdateEmail } from "../services/emailService.js";
import ApiError from "../utils/ApiError.js";
import asyncHandler from "../utils/asyncHandler.js";

const LOW_STOCK_THRESHOLD = 5;

const DELIVERY_STAGES = [
  "PLACED",
  "CONFIRMED",
  "CRAFTING",
  "SHIPPED",
  "OUT_FOR_DELIVERY",
  "DELIVERED",
];

const ALL_ORDER_STATUSES = [...DELIVERY_STAGES, "CANCELLED"];
const PAYMENT_STATUSES = ["PENDING", "PAID", "FAILED", "REFUNDED"];

const ALLOWED_TRANSITIONS = {
  PLACED: ["CONFIRMED", "CANCELLED"],
  CONFIRMED: ["CRAFTING", "SHIPPED", "CANCELLED"],
  CRAFTING: ["SHIPPED", "CANCELLED"],
  SHIPPED: ["OUT_FOR_DELIVERY", "DELIVERED"],
  OUT_FOR_DELIVERY: ["DELIVERED"],
  DELIVERED: [],
  CANCELLED: [],
};

const listAdminOrdersSchema = z.object({
  search: z.string().trim().max(120).optional(),
  status: z.enum(ALL_ORDER_STATUSES).optional(),
  paymentStatus: z.enum(PAYMENT_STATUSES).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  sort: z.enum(["newest", "oldest", "amount_desc", "amount_asc"]).default("newest"),
});

const updateStatusSchema = z.object({
  status: z.enum(ALL_ORDER_STATUSES),
  note: z.string().trim().max(500).optional(),
  trackingNumber: z.string().trim().max(100).optional(),
});

const adminOrderInclude = {
  user: {
    select: {
      id: true,
      name: true,
      email: true,
    },
  },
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

function toCurrency(value) {
  return Number(Number(value || 0).toFixed(2));
}

function formatAdminOrder(order) {
  return {
    id: order.id,
    orderNumber: order.orderNumber,
    status: order.status,
    subtotal: Number(order.subtotal),
    shippingFee: Number(order.shippingFee),
    taxAmount: Number(order.taxAmount),
    totalAmount: Number(order.totalAmount),
    customer: order.user || null,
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
    })),
    payment: order.payment
      ? {
          id: order.payment.id,
          provider: order.payment.provider,
          method: order.payment.method,
          status: order.payment.status,
          amount: Number(order.payment.amount),
          currency: order.payment.currency,
          providerOrderId: order.payment.providerOrderId,
          transactionId: order.payment.transactionId,
          paidAt: order.payment.paidAt,
        }
      : null,
    createdAt: order.createdAt,
    updatedAt: order.updatedAt,
  };
}

// GET /api/admin/stats (and /api/admin/dashboard alias)
export const getAdminStats = asyncHandler(async (_req, res) => {
  const [
    statusGroups,
    paidRevenueAgg,
    pendingCodAgg,
    bookedRevenueAgg,
    customerCount,
    totalProducts,
    activeProducts,
    outOfStockProducts,
    lowStockItems,
    pendingInquiries,
    totalInquiries,
    totalReviews,
    recentOrders,
  ] = await Promise.all([
    prisma.order.groupBy({
      by: ["status"],
      _count: { _all: true },
    }),
    prisma.payment.aggregate({
      where: { status: "PAID" },
      _sum: { amount: true },
    }),
    prisma.payment.aggregate({
      where: {
        provider: "COD",
        status: "PENDING",
        order: { status: { not: "CANCELLED" } },
      },
      _sum: { amount: true },
    }),
    prisma.order.aggregate({
      where: { status: { not: "CANCELLED" } },
      _sum: { totalAmount: true },
    }),
    prisma.user.count({ where: { role: "CUSTOMER" } }),
    prisma.product.count(),
    prisma.product.count({ where: { isActive: true } }),
    prisma.product.count({ where: { isActive: true, stock: 0 } }),
    prisma.product.findMany({
      where: { isActive: true, stock: { lte: LOW_STOCK_THRESHOLD } },
      orderBy: { stock: "asc" },
      take: 5,
      select: { id: true, name: true, slug: true, stock: true, price: true },
    }),
    prisma.inquiry.count({ where: { status: "PENDING" } }),
    prisma.inquiry.count(),
    prisma.review.count(),
    prisma.order.findMany({
      orderBy: { createdAt: "desc" },
      take: 5,
      include: adminOrderInclude,
    }),
  ]);

  const byStatus = ALL_ORDER_STATUSES.reduce((acc, status) => {
    acc[status] = 0;
    return acc;
  }, {});

  let totalOrders = 0;
  for (const row of statusGroups) {
    byStatus[row.status] = row._count._all;
    totalOrders += row._count._all;
  }

  const deliveredOrders = byStatus.DELIVERED;
  const cancelledOrders = byStatus.CANCELLED;
  const activeOrders = totalOrders - deliveredOrders - cancelledOrders;

  res.status(200).json({
    success: true,
    message: "Admin statistics fetched successfully.",
    data: {
      orders: {
        total: totalOrders,
        active: activeOrders,
        delivered: deliveredOrders,
        cancelled: cancelledOrders,
        byStatus,
      },
      revenue: {
        totalPaid: toCurrency(paidRevenueAgg._sum.amount),
        pendingCod: toCurrency(pendingCodAgg._sum.amount),
        totalBooked: toCurrency(bookedRevenueAgg._sum.totalAmount),
        currency: "INR",
      },
      customers: {
        total: customerCount,
      },
      products: {
        total: totalProducts,
        active: activeProducts,
        outOfStock: outOfStockProducts,
        lowStockThreshold: LOW_STOCK_THRESHOLD,
        lowStockItems: lowStockItems.map((p) => ({ ...p, price: Number(p.price) })),
      },
      inquiries: {
        pending: pendingInquiries,
        total: totalInquiries,
      },
      reviews: {
        total: totalReviews,
      },
      recentOrders: recentOrders.map(formatAdminOrder),
    },
  });
});

// GET /api/admin/orders
export const listAdminOrders = asyncHandler(async (req, res) => {
  const normalizedQuery = {
    search: req.query.search,
    status: req.query.status ? String(req.query.status).trim().toUpperCase() : undefined,
    paymentStatus: req.query.paymentStatus
      ? String(req.query.paymentStatus).trim().toUpperCase()
      : undefined,
    page: req.query.page,
    limit: req.query.limit,
    sort: req.query.sort,
  };

  const parsed = listAdminOrdersSchema.safeParse(normalizedQuery);
  if (!parsed.success) {
    throw new ApiError(400, parsed.error.issues.map((i) => i.message).join(", "));
  }

  const { search, status, paymentStatus, page, limit, sort } = parsed.data;

  const where = {};
  if (status) where.status = status;
  if (paymentStatus) where.payment = { is: { status: paymentStatus } };
  if (search) {
    where.OR = [
      { orderNumber: { contains: search, mode: "insensitive" } },
      { shippingName: { contains: search, mode: "insensitive" } },
      { shippingPhone: { contains: search, mode: "insensitive" } },
      { user: { is: { name: { contains: search, mode: "insensitive" } } } },
      { user: { is: { email: { contains: search, mode: "insensitive" } } } },
    ];
  }

  const orderByMap = {
    newest: { createdAt: "desc" },
    oldest: { createdAt: "asc" },
    amount_desc: { totalAmount: "desc" },
    amount_asc: { totalAmount: "asc" },
  };

  const skip = (page - 1) * limit;

  const [total, orders] = await Promise.all([
    prisma.order.count({ where }),
    prisma.order.findMany({
      where,
      orderBy: orderByMap[sort],
      skip,
      take: limit,
      include: adminOrderInclude,
    }),
  ]);

  res.status(200).json({
    success: true,
    message: "Admin orders fetched successfully.",
    data: {
      orders: orders.map(formatAdminOrder),
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
      stages: DELIVERY_STAGES,
    },
  });
});

// GET /api/admin/orders/:id
export const getAdminOrder = asyncHandler(async (req, res) => {
  const idOrCode = req.params.id?.trim();
  if (!idOrCode) {
    throw new ApiError(400, "Order ID or order number is required.");
  }

  const order = await prisma.order.findFirst({
    where: {
      OR: [{ id: idOrCode }, { orderNumber: idOrCode.toUpperCase() }],
    },
    include: adminOrderInclude,
  });

  if (!order) {
    throw new ApiError(404, "Order not found.");
  }

  res.status(200).json({
    success: true,
    message: "Admin order fetched successfully.",
    data: { order: formatAdminOrder(order) },
  });
});

// PATCH /api/admin/orders/:id/status
export const updateOrderStatus = asyncHandler(async (req, res) => {
  const idOrCode = req.params.id?.trim();
  if (!idOrCode) {
    throw new ApiError(400, "Order ID or order number is required.");
  }

  const parsed = updateStatusSchema.safeParse({
    ...req.body,
    status: req.body?.status ? String(req.body.status).trim().toUpperCase() : undefined,
  });
  if (!parsed.success) {
    throw new ApiError(400, parsed.error.issues.map((i) => i.message).join(", "));
  }

  const { status: nextStatus, note, trackingNumber } = parsed.data;

  const existingOrder = await prisma.order.findFirst({
    where: {
      OR: [{ id: idOrCode }, { orderNumber: idOrCode.toUpperCase() }],
    },
    include: adminOrderInclude,
  });

  if (!existingOrder) {
    throw new ApiError(404, "Order not found.");
  }

  const previousStatus = existingOrder.status;

  if (previousStatus === nextStatus) {
    return res.status(200).json({
      success: true,
      message: `Order is already in status ${nextStatus}.`,
      data: {
        order: formatAdminOrder(existingOrder),
        emailNotification: { sent: false, skipped: true, reason: "UNCHANGED_STATUS" },
      },
    });
  }

  const allowedNext = ALLOWED_TRANSITIONS[previousStatus] || [];
  if (!allowedNext.includes(nextStatus)) {
    throw new ApiError(
      409,
      `Cannot transition order from "${previousStatus}" to "${nextStatus}". Allowed: ${allowedNext.join(", ") || "none"}.`
    );
  }

  const isCancelling = nextStatus === "CANCELLED";
  const shouldRestoreStock =
    isCancelling &&
    (!existingOrder.payment ||
      existingOrder.payment.provider === "COD" ||
      existingOrder.payment.status === "PAID");
  const refundRequired = isCancelling && existingOrder.payment?.status === "PAID";
  const shouldMarkCodPaid =
    nextStatus === "DELIVERED" &&
    existingOrder.payment?.provider === "COD" &&
    existingOrder.payment?.status === "PENDING";

  const noteParts = [existingOrder.notes].filter(Boolean);
  if (trackingNumber) noteParts.push(`Tracking: ${trackingNumber}`);
  if (note) noteParts.push(`[${nextStatus}] ${note}`);
  if (refundRequired) noteParts.push("Refund pending (manual initiation required)");
  const updatedNotes = noteParts.length > 0 ? noteParts.join(" | ") : null;

  const updatedOrder = await prisma.$transaction(
    async (tx) => {
      const claim = await tx.order.updateMany({
        where: {
          id: existingOrder.id,
          status: previousStatus,
        },
        data: {
          status: nextStatus,
          notes: updatedNotes,
        },
      });

      if (claim.count === 0) {
        throw new ApiError(409, "Order status was modified concurrently. Please refresh and retry.");
      }

      if (shouldRestoreStock) {
        for (const item of existingOrder.items) {
          await tx.product.update({
            where: { id: item.productId },
            data: { stock: { increment: item.quantity } },
          });
        }
      }

      if (shouldMarkCodPaid) {
        await tx.payment.update({
          where: { orderId: existingOrder.id },
          data: { status: "PAID", paidAt: new Date() },
        });
      }

      return tx.order.findUnique({
        where: { id: existingOrder.id },
        include: adminOrderInclude,
      });
    },
    { maxWait: 10000, timeout: 15000 }
  );

  // Send status email after transaction commits so Brevo errors never roll back DB updates
  const emailNotification = await sendOrderStatusUpdateEmail(
    updatedOrder,
    updatedOrder.user,
    previousStatus,
    nextStatus,
    { note, trackingNumber, reason: isCancelling ? note : undefined }
  );

  return res.status(200).json({
    success: true,
    message: `Order status updated from ${previousStatus} to ${nextStatus}.`,
    data: {
      order: formatAdminOrder(updatedOrder),
      stockRestored: shouldRestoreStock,
      refundRequired,
      emailNotification,
    },
  });
});

export const getDashboard = getAdminStats;
