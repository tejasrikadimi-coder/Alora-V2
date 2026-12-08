import { prisma } from "../config/db.js";
import ApiError from "../utils/ApiError.js";
import asyncHandler from "../utils/asyncHandler.js";
import { notImplemented } from "./controllerHelpers.js";
import { z } from "zod";
function extractCategory(description) {
  if (!description) return "Handcrafted Jewelry";
  const match = description.match(/^Category:\s*([^|]+)\|/i);
  return match ? match[1].trim() : "Handcrafted Jewelry";
}

function formatProduct(product) {
  const reviews = Array.isArray(product.reviews) ? product.reviews : [];
  const reviewCount = reviews.length;
  const averageRating =
    reviewCount > 0
      ? Number(
          (
            reviews.reduce((sum, item) => sum + item.rating, 0) / reviewCount
          ).toFixed(1)
        )
      : 0;

  return {
    id: product.id,
    name: product.name,
    slug: product.slug,
    category: extractCategory(product.description),
    description: product.description,
    price: Number(product.price),
    stock: product.stock,
    inStock: product.stock > 0,
    imageUrl: product.imageUrl,
    isActive: product.isActive,
    averageRating,
    reviewCount,
    createdAt: product.createdAt,
    updatedAt: product.updatedAt,
    ...(product.reviews ? { reviews } : {}),
  };
}

function resolveSortOrder(sort) {
  switch (String(sort || "newest").toLowerCase()) {
    case "price_asc":
    case "price-asc":
      return { price: "asc" };
    case "price_desc":
    case "price-desc":
      return { price: "desc" };
    case "oldest":
      return { createdAt: "asc" };
    case "name_asc":
      return { name: "asc" };
    case "name_desc":
      return { name: "desc" };
    case "newest":
    default:
      return { createdAt: "desc" };
  }
}

export const listProducts = asyncHandler(async (req, res) => {
  const search = req.query.search?.trim();
  const category = req.query.category?.trim();
  const minPriceRaw = req.query.minPrice;
  const maxPriceRaw = req.query.maxPrice;
  const inStockRaw = req.query.inStock;
  const sort = req.query.sort;

  const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
  const limit = Math.min(50, Math.max(1, Number.parseInt(req.query.limit, 10) || 12));
  const skip = (page - 1) * limit;

  const andConditions = [{ isActive: true }];

  if (search) {
    andConditions.push({
      OR: [
        { name: { contains: search, mode: "insensitive" } },
        { description: { contains: search, mode: "insensitive" } },
        { slug: { contains: search, mode: "insensitive" } },
      ],
    });
  }

  if (category && category.toLowerCase() !== "all") {
    andConditions.push({
      OR: [
        { description: { startsWith: `Category: ${category}`, mode: "insensitive" } },
        { description: { contains: category, mode: "insensitive" } },
        { name: { contains: category, mode: "insensitive" } },
      ],
    });
  }

  const priceFilter = {};
  if (minPriceRaw !== undefined && minPriceRaw !== "") {
    const minPrice = Number(minPriceRaw);
    if (Number.isNaN(minPrice) || minPrice < 0) {
      throw new ApiError(400, "minPrice must be a valid non-negative number.");
    }
    priceFilter.gte = minPrice;
  }

  if (maxPriceRaw !== undefined && maxPriceRaw !== "") {
    const maxPrice = Number(maxPriceRaw);
    if (Number.isNaN(maxPrice) || maxPrice < 0) {
      throw new ApiError(400, "maxPrice must be a valid non-negative number.");
    }
    priceFilter.lte = maxPrice;
  }

  if (
    priceFilter.gte !== undefined &&
    priceFilter.lte !== undefined &&
    priceFilter.gte > priceFilter.lte
  ) {
    throw new ApiError(400, "minPrice cannot be greater than maxPrice.");
  }

  if (Object.keys(priceFilter).length > 0) {
    andConditions.push({ price: priceFilter });
  }

  if (inStockRaw === "true" || inStockRaw === "1") {
    andConditions.push({ stock: { gt: 0 } });
  } else if (inStockRaw === "false" || inStockRaw === "0") {
    andConditions.push({ stock: { lte: 0 } });
  }

  const where = { AND: andConditions };
  const orderBy = resolveSortOrder(sort);

  const [products, total] = await Promise.all([
    prisma.product.findMany({
      where,
      orderBy,
      skip,
      take: limit,
      include: {
        reviews: {
          select: { rating: true },
        },
      },
    }),
    prisma.product.count({ where }),
  ]);

  const totalPages = Math.ceil(total / limit);

  res.status(200).json({
    success: true,
    message: "Products fetched successfully",
    data: {
      products: products.map(formatProduct),
      pagination: {
        total,
        page,
        limit,
        totalPages,
        hasNextPage: page < totalPages,
        hasPrevPage: page > 1,
      },
    },
  });
});

const createReviewSchema = z.object({
  rating: z.coerce.number().int().min(1, "Rating must be at least 1").max(5, "Rating cannot exceed 5"),
  comment: z.string().trim().min(3, "Comment must be at least 3 characters").max(1000).optional(),
});

export const createProductReview = async (req, res, next) => {
  try {
    const productId = req.params.id?.trim();
    if (!productId) {
      throw new ApiError(400, "Product ID is required.");
    }

    const parsed = createReviewSchema.safeParse(req.body);
    if (!parsed.success) {
      const message = parsed.error.issues.map((issue) => issue.message).join(", ");
      throw new ApiError(400, message);
    }

    // 1. Ensure product exists
    const product = await prisma.product.findUnique({
      where: { id: productId },
      select: { id: true, name: true },
    });

    if (!product) {
      throw new ApiError(404, "Product not found.");
    }

    // 2. Verify user has a DELIVERED order containing this product
    const deliveredPurchase = await prisma.orderItem.findFirst({
      where: {
        productId,
        order: {
          userId: req.user.id,
          status: "DELIVERED",
        },
      },
      select: { id: true },
    });

    if (!deliveredPurchase) {
      throw new ApiError(
        403,
        "Only verified buyers with a delivered order for this product can leave a review."
      );
    }

    // 3. Prevent duplicate review by the same user on the same product
    const existingReview = await prisma.review.findFirst({
      where: {
        productId,
        userId: req.user.id,
      },
      select: { id: true },
    });

    if (existingReview) {
      throw new ApiError(409, "You have already submitted a review for this product.");
    }

    // 4. Create the review (adjust `comment` if your schema uses a different field name)
    const review = await prisma.review.create({
      data: {
        productId,
        userId: req.user.id,
        rating: parsed.data.rating,
        comment: parsed.data.comment ?? null,
      },
      include: {
        user: {
          select: { id: true, name: true },
        },
      },
    });

    return res.status(201).json({
      success: true,
      message: "Review submitted successfully.",
      data: { review },
    });
  } catch (error) {
    if (error?.code === "P2002") {
      return next(new ApiError(409, "You have already submitted a review for this product."));
    }
    return next(error);
  }
};
export const getProductBySlug = asyncHandler(async (req, res) => {
  const slug = req.params.slug?.trim();
  if (!slug) {
    throw new ApiError(400, "Product slug is required.");
  }

  const product = await prisma.product.findFirst({
    where: {
      slug,
      isActive: true,
    },
    include: {
      reviews: {
        include: {
          user: {
            select: {
              id: true,
              name: true,
            },
          },
        },
        orderBy: { createdAt: "desc" },
      },
    },
  });

  if (!product) {
    throw new ApiError(404, "Product not found.");
  }

  const category = extractCategory(product.description);

  const sameCategoryRelated = await prisma.product.findMany({
    where: {
      isActive: true,
      id: { not: product.id },
      description: {
        startsWith: `Category: ${category}`,
        mode: "insensitive",
      },
    },
    orderBy: { createdAt: "desc" },
    take: 4,
    include: {
      reviews: {
        select: { rating: true },
      },
    },
  });

  let relatedRecords = sameCategoryRelated;

  if (relatedRecords.length < 4) {
    const excludedIds = [product.id, ...relatedRecords.map((item) => item.id)];
    const fallbackRelated = await prisma.product.findMany({
      where: {
        isActive: true,
        id: { notIn: excludedIds },
      },
      orderBy: { createdAt: "desc" },
      take: 4 - relatedRecords.length,
      include: {
        reviews: {
          select: { rating: true },
        },
      },
    });
    relatedRecords = [...relatedRecords, ...fallbackRelated];
  }

  res.status(200).json({
    success: true,
    message: "Product details fetched successfully",
    data: {
      product: formatProduct(product),
      relatedProducts: relatedRecords.map(formatProduct),
    },
  });
});

export const getProduct = getProductBySlug;
export const createProduct = notImplemented("Product creation");
export const updateProduct = notImplemented("Product updates");
export const deleteProduct = notImplemented("Product deletion");
