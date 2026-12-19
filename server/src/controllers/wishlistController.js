import { prisma } from "../config/db.js";
import ApiError from "../utils/ApiError.js";
import asyncHandler from "../utils/asyncHandler.js";

// GET /api/wishlist
export const getWishlist = asyncHandler(async (req, res) => {
  const userId = req.user.id;

  const wishlistRows = await prisma.wishlistItem.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
    include: {
      product: {
        select: {
          id: true,
          name: true,
          slug: true,
          description: true,
          price: true,
          stock: true,
          imageUrl: true,
          isActive: true,
        },
      },
    },
  });

  const items = wishlistRows
    .filter((row) => row.product && row.product.isActive)
    .map((row) => ({
      id: row.id,
      productId: row.productId,
      addedAt: row.createdAt,
      product: {
        ...row.product,
        price: Number(row.product.price),
        inStock: row.product.stock > 0,
      },
    }));

  res.status(200).json({
    success: true,
    message: "Wishlist fetched successfully",
    data: {
      items,
      count: items.length,
    },
  });
});

// POST /api/wishlist/toggle
export const toggleWishlistItem = asyncHandler(async (req, res) => {
  const userId = req.user.id;
  const productId = (req.body.productId || req.params.productId)?.trim();

  if (!productId) {
    throw new ApiError(400, "productId is required.");
  }

  const product = await prisma.product.findUnique({
    where: { id: productId },
    select: { id: true, isActive: true },
  });

  if (!product || !product.isActive) {
    throw new ApiError(404, "Product not found or unavailable.");
  }

  const existing = await prisma.wishlistItem.findUnique({
    where: {
      userId_productId: { userId, productId },
    },
  });

  if (existing) {
    await prisma.wishlistItem.delete({
      where: { id: existing.id },
    });

    return res.status(200).json({
      success: true,
      message: "Removed from wishlist",
      data: {
        wishlisted: false,
        productId,
      },
    });
  }

  await prisma.wishlistItem.create({
    data: { userId, productId },
  });

  res.status(201).json({
    success: true,
    message: "Added to wishlist",
    data: {
      wishlisted: true,
      productId,
    },
  });
});