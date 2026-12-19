import { z } from "zod";
import { prisma } from "../config/db.js";
import ApiError from "../utils/ApiError.js";
import asyncHandler from "../utils/asyncHandler.js";
import {
  deleteImageByUrl,
  ensureCloudinaryConfigured,
  uploadImageBuffer,
} from "../config/cloudinary.js";

function extractCategory(description) {
  if (!description) return "Handcrafted Jewelry";
  const match = description.match(/^Category:\s*([^|]+)\|/i);
  return match ? match[1].trim() : "Handcrafted Jewelry";
}

function buildProductDescription(category, description) {
  const rawDesc = description?.trim() || "";
  const cleanDesc = rawDesc.replace(/^Category:\s*[^|]+\|\s*/i, "").trim();
  const cleanCategory = category?.trim();

  if (!cleanCategory) return cleanDesc || null;
  return cleanDesc
    ? `Category: ${cleanCategory} | ${cleanDesc}`
    : `Category: ${cleanCategory} | Handcrafted Alora piece`;
}

async function generateUniqueSlug(name, excludeProductId = null) {
  const baseSlug =
    name
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || "product";

  let candidate = baseSlug;
  let counter = 1;

  while (true) {
    const existing = await prisma.product.findUnique({
      where: { slug: candidate },
      select: { id: true },
    });

    if (!existing || existing.id === excludeProductId) {
      return candidate;
    }

    counter += 1;
    candidate = `${baseSlug}-${counter}`;
  }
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

    const product = await prisma.product.findUnique({
      where: { id: productId },
      select: { id: true, name: true },
    });

    if (!product) {
      throw new ApiError(404, "Product not found.");
    }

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

    const review = await prisma.review.create({
      data: {
        productId,
        userId: req.user.id,
        rating: parsed.data.rating,
        comment: parsed.data.comment ?? null,
        isVerifiedPurchase: true,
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

export const createProduct = asyncHandler(async (req, res) => {
  const { name, category, description, price, stock, imageUrl, isActive } = req.body;

  let slug = await generateUniqueSlug(name);
  let uploadedImageUrl = imageUrl?.trim() || null;

  if (req.file) {
    if (!ensureCloudinaryConfigured()) {
      throw new ApiError(500, "Cloudinary is not configured on the server.");
    }
    const uploadResult = await uploadImageBuffer(req.file.buffer);
    uploadedImageUrl = uploadResult.secure_url;
  }

  try {
    let product;
    for (let attempt = 0; attempt < 3; attempt += 1) {
      try {
        product = await prisma.product.create({
          data: {
            name,
            slug,
            description: buildProductDescription(category, description),
            price,
            stock: stock ?? 0,
            imageUrl: uploadedImageUrl,
            isActive: isActive ?? true,
          },
          include: {
            reviews: { select: { rating: true } },
          },
        });
        break;
      } catch (err) {
        if (err?.code === "P2002" && attempt < 2) {
          slug = await generateUniqueSlug(`${name}-${Date.now().toString().slice(-4)}`);
          continue;
        }
        throw err;
      }
    }

    res.status(201).json({
      success: true,
      message: "Product created successfully",
      data: {
        product: formatProduct(product),
      },
    });
  } catch (error) {
    if (req.file && uploadedImageUrl) {
      await deleteImageByUrl(uploadedImageUrl);
    }
    throw error;
  }
});

export const updateProduct = asyncHandler(async (req, res) => {
  const { id } = req.params;

  const existing = await prisma.product.findUnique({ where: { id } });
  if (!existing) {
    throw new ApiError(404, "Product not found.");
  }

  const { name, category, description, price, stock, imageUrl, isActive } = req.body;

  let nextSlug =
    name && name !== existing.name
      ? await generateUniqueSlug(name, existing.id)
      : existing.slug;

  const nextDescription =
    category !== undefined || description !== undefined
      ? buildProductDescription(
          category !== undefined ? category : extractCategory(existing.description),
          description !== undefined ? description : existing.description
        )
      : existing.description;

  let nextImageUrl = existing.imageUrl;
  let newlyUploadedUrl = null;

  if (req.file) {
    if (!ensureCloudinaryConfigured()) {
      throw new ApiError(500, "Cloudinary is not configured on the server.");
    }
    const uploadResult = await uploadImageBuffer(req.file.buffer);
    newlyUploadedUrl = uploadResult.secure_url;
    nextImageUrl = newlyUploadedUrl;
  } else if (imageUrl !== undefined) {
    nextImageUrl = imageUrl ? imageUrl.trim() : null;
  }

  try {
    let updated;
    for (let attempt = 0; attempt < 3; attempt += 1) {
      try {
        updated = await prisma.product.update({
          where: { id },
          data: {
            ...(name !== undefined && { name, slug: nextSlug }),
            ...(nextDescription !== existing.description && { description: nextDescription }),
            ...(price !== undefined && { price }),
            ...(stock !== undefined && { stock }),
            ...(nextImageUrl !== existing.imageUrl && { imageUrl: nextImageUrl }),
            ...(isActive !== undefined && { isActive }),
          },
          include: {
            reviews: { select: { rating: true } },
          },
        });
        break;
      } catch (err) {
        if (err?.code === "P2002" && name !== undefined && attempt < 2) {
          nextSlug = await generateUniqueSlug(
            `${name}-${Date.now().toString().slice(-4)}`,
            existing.id
          );
          continue;
        }
        throw err;
      }
    }

    if (existing.imageUrl && existing.imageUrl !== nextImageUrl) {
      await deleteImageByUrl(existing.imageUrl);
    }

    res.status(200).json({
      success: true,
      message: "Product updated successfully",
      data: {
        product: formatProduct(updated),
      },
    });
  } catch (error) {
    if (newlyUploadedUrl) {
      await deleteImageByUrl(newlyUploadedUrl);
    }
    throw error;
  }
});

export const deleteProduct = asyncHandler(async (req, res) => {
  const { id } = req.params;

  const existing = await prisma.product.findUnique({
    where: { id },
    include: {
      _count: { select: { orderItems: true } },
    },
  });

  if (!existing) {
    throw new ApiError(404, "Product not found.");
  }

  if (existing._count.orderItems > 0) {
    throw new ApiError(
      409,
      "Cannot delete a product that appears in existing orders. Set isActive to false to archive it instead."
    );
  }

  await prisma.product.delete({ where: { id } });

  if (existing.imageUrl) {
    await deleteImageByUrl(existing.imageUrl);
  }

  res.status(200).json({
    success: true,
    message: "Product deleted successfully",
    data: null,
  });
});
