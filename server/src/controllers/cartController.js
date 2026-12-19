import { prisma } from "../config/db.js";
import ApiError from "../utils/ApiError.js";
import asyncHandler from "../utils/asyncHandler.js";

// Helper: Fetches the user's cart and calculates totals on the server
async function buildCartResponse(userId) {
  const cartItems = await prisma.cartItem.findMany({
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

  let subtotal = 0;
  let totalItems = 0;

  const items = cartItems.map((item) => {
    const unitPrice = Number(item.product.price);
    const lineTotal = Number((unitPrice * item.quantity).toFixed(2));
    subtotal += lineTotal;
    totalItems += item.quantity;

    return {
      id: item.id,
      productId: item.productId,
      quantity: item.quantity,
      unitPrice,
      lineTotal,
      inStock: item.product.isActive && item.product.stock > 0,
      availableStock: item.product.stock,
      exceedsStock: item.quantity > item.product.stock,
      product: {
        ...item.product,
        price: unitPrice,
      },
    };
  });

  return {
    items,
    totalItems,
    subtotal: Number(subtotal.toFixed(2)),
  };
}

// GET /api/cart
export const getCart = asyncHandler(async (req, res) => {
  const cart = await buildCartResponse(req.user.id);

  res.status(200).json({
    success: true,
    message: "Cart fetched successfully",
    data: cart,
  });
});

// POST /api/cart  &  POST /api/cart/items
export const addToCart = asyncHandler(async (req, res) => {
  const userId = req.user.id;
  const productId = req.body.productId?.trim();
  const quantity = req.body.quantity === undefined ? 1 : Number(req.body.quantity);

  if (!productId) {
    throw new ApiError(400, "productId is required.");
  }
  if (!Number.isInteger(quantity) || quantity < 1) {
    throw new ApiError(400, "quantity must be a positive integer.");
  }

  const product = await prisma.product.findUnique({
    where: { id: productId },
  });

  if (!product || !product.isActive) {
    throw new ApiError(404, "Product not found or unavailable.");
  }
  if (product.stock <= 0) {
    throw new ApiError(400, "This product is currently out of stock.");
  }

  const existingItem = await prisma.cartItem.findUnique({
    where: {
      userId_productId: { userId, productId },
    },
  });

  const newQuantity = (existingItem ? existingItem.quantity : 0) + quantity;

  if (newQuantity > product.stock) {
    throw new ApiError(
      400,
      `Only ${product.stock} unit(s) available in stock.`
    );
  }

  await prisma.cartItem.upsert({
    where: {
      userId_productId: { userId, productId },
    },
    update: { quantity: newQuantity },
    create: { userId, productId, quantity: newQuantity },
  });

  const cart = await buildCartResponse(userId);

  res.status(200).json({
    success: true,
    message: "Item added to cart",
    data: cart,
  });
});

// PUT /api/cart/:productId  &  PUT /api/cart/items/:productId
export const updateCartItem = asyncHandler(async (req, res) => {
  const userId = req.user.id;
  const targetId = req.params.productId?.trim();
  const quantity = Number(req.body.quantity);

  if (!targetId) {
    throw new ApiError(400, "Product ID is required.");
  }
  if (!Number.isInteger(quantity) || quantity < 0) {
    throw new ApiError(400, "quantity must be 0 or a positive integer.");
  }

  const existingItem = await prisma.cartItem.findFirst({
    where: {
      userId,
      OR: [{ productId: targetId }, { id: targetId }],
    },
    include: { product: true },
  });

  if (!existingItem) {
    throw new ApiError(404, "Item not found in your cart.");
  }

  if (quantity === 0) {
    await prisma.cartItem.delete({
      where: { id: existingItem.id },
    });
  } else {
    if (!existingItem.product.isActive) {
      throw new ApiError(400, "This product is no longer available.");
    }
    if (quantity > existingItem.product.stock) {
      throw new ApiError(
        400,
        `Only ${existingItem.product.stock} unit(s) available in stock.`
      );
    }

    await prisma.cartItem.update({
      where: { id: existingItem.id },
      data: { quantity },
    });
  }

  const cart = await buildCartResponse(userId);

  res.status(200).json({
    success: true,
    message: quantity === 0 ? "Item removed from cart" : "Cart updated",
    data: cart,
  });
});

// DELETE /api/cart/:productId  &  DELETE /api/cart/items/:productId
export const removeFromCart = asyncHandler(async (req, res) => {
  const userId = req.user.id;
  const targetId = req.params.productId?.trim();

  if (!targetId) {
    throw new ApiError(400, "Product ID is required.");
  }

  const existingItem = await prisma.cartItem.findFirst({
    where: {
      userId,
      OR: [{ productId: targetId }, { id: targetId }],
    },
  });

  if (!existingItem) {
    throw new ApiError(404, "Item not found in your cart.");
  }

  await prisma.cartItem.delete({
    where: { id: existingItem.id },
  });

  const cart = await buildCartResponse(userId);

  res.status(200).json({
    success: true,
    message: "Item removed from cart",
    data: cart,
  });
});

// DELETE /api/cart
export const clearCart = asyncHandler(async (req, res) => {
  const userId = req.user.id;
  await prisma.cartItem.deleteMany({ where: { userId } });

  res.status(200).json({
    success: true,
    message: "Cart cleared",
    data: { items: [], totalItems: 0, subtotal: 0 },
  });
});

// POST /api/cart/sync (Merges guest localStorage items on login)
export const syncCart = asyncHandler(async (req, res) => {
  const userId = req.user.id;
  const guestItems = req.body.items;

  if (!Array.isArray(guestItems)) {
    throw new ApiError(400, "items must be an array of { productId, quantity }.");
  }

  // 1. Deduplicate guest items in a Map so duplicate productIds sum cleanly
  const mergedGuestMap = new Map();
  for (const rawItem of guestItems) {
    const productId = rawItem?.productId?.trim();
    const qty = Number(rawItem?.quantity);
    if (!productId || !Number.isInteger(qty) || qty < 1) continue;
    mergedGuestMap.set(productId, (mergedGuestMap.get(productId) || 0) + qty);
  }

  const productIds = Array.from(mergedGuestMap.keys());

  if (productIds.length > 0) {
    // 2. Fetch all matching active products & existing cart rows in 2 bulk queries (avoids N+1 queries)
    const [products, existingItems] = await Promise.all([
      prisma.product.findMany({
        where: {
          id: { in: productIds },
          isActive: true,
          stock: { gt: 0 },
        },
        select: { id: true, stock: true },
      }),
      prisma.cartItem.findMany({
        where: {
          userId,
          productId: { in: productIds },
        },
      }),
    ]);

    const productMap = new Map(products.map((p) => [p.id, p]));
    const existingMap = new Map(existingItems.map((c) => [c.productId, c.quantity]));

    // 3. Build atomic upsert operations capped at live product.stock
    const operations = [];
    for (const [productId, guestQty] of mergedGuestMap.entries()) {
      const product = productMap.get(productId);
      if (!product) continue;

      const currentQty = existingMap.get(productId) || 0;
      const finalQty = Math.min(currentQty + guestQty, product.stock);

      operations.push(
        prisma.cartItem.upsert({
          where: { userId_productId: { userId, productId } },
          update: { quantity: finalQty },
          create: { userId, productId, quantity: finalQty },
        })
      );
    }

    if (operations.length > 0) {
      await prisma.$transaction(operations);
    }
  }

  const cart = await buildCartResponse(userId);

  res.status(200).json({
    success: true,
    message: "Cart synced successfully",
    data: cart,
  });
});