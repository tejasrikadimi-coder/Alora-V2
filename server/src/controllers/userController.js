import { prisma } from "../config/db.js";
import ApiError from "../utils/ApiError.js";
import asyncHandler from "../utils/asyncHandler.js";

const addressSelect = {
  id: true,
  label: true,
  fullName: true,
  phone: true,
  line1: true,
  line2: true,
  city: true,
  state: true,
  pincode: true,
  isDefault: true,
  createdAt: true,
  updatedAt: true,
};

export const getMyProfile = asyncHandler(async (req, res) => {
  const user = await prisma.user.findUnique({
    where: { id: req.user.id },
    select: {
      id: true,
      name: true,
      email: true,
      googleId: true,
      role: true,
      createdAt: true,
      updatedAt: true,
      addresses: {
        select: addressSelect,
        orderBy: [{ isDefault: "desc" }, { createdAt: "desc" }],
      },
    },
  });

  if (!user) {
    throw new ApiError(404, "User not found.");
  }

  res.status(200).json({
    success: true,
    message: "User profile fetched successfully",
    data: { user },
  });
});

export const getMyAddresses = asyncHandler(async (req, res) => {
  const addresses = await prisma.address.findMany({
    where: { userId: req.user.id },
    select: addressSelect,
    orderBy: [{ isDefault: "desc" }, { createdAt: "desc" }],
  });

  res.status(200).json({
    success: true,
    message: "Addresses fetched successfully",
    data: { addresses },
  });
});

export const createAddress = asyncHandler(async (req, res) => {
  const userId = req.user.id;

  const address = await prisma.$transaction(async (tx) => {
    const existingCount = await tx.address.count({ where: { userId } });
    const shouldBeDefault = existingCount === 0 ? true : Boolean(req.body.isDefault);

    if (shouldBeDefault && existingCount > 0) {
      await tx.address.updateMany({
        where: { userId, isDefault: true },
        data: { isDefault: false },
      });
    }

    return tx.address.create({
      data: {
        userId,
        label: req.body.label || "Home",
        fullName: req.body.fullName,
        phone: req.body.phone,
        line1: req.body.line1,
        line2: req.body.line2 || null,
        city: req.body.city,
        state: req.body.state,
        pincode: req.body.pincode,
        isDefault: shouldBeDefault,
      },
      select: addressSelect,
    });
  });

  res.status(201).json({
    success: true,
    message: "Address added successfully",
    data: { address },
  });
});

export const updateAddress = asyncHandler(async (req, res) => {
  const userId = req.user.id;
  const { addressId } = req.params;

  const address = await prisma.$transaction(async (tx) => {
    const existing = await tx.address.findFirst({
      where: { id: addressId, userId },
    });

    if (!existing) {
      throw new ApiError(404, "Address not found.");
    }

    if (req.body.isDefault === true && !existing.isDefault) {
      await tx.address.updateMany({
        where: { userId, isDefault: true },
        data: { isDefault: false },
      });
    }

    await tx.address.updateMany({
      where: { id: addressId, userId },
      data: {
        ...(req.body.label !== undefined && { label: req.body.label }),
        ...(req.body.fullName !== undefined && { fullName: req.body.fullName }),
        ...(req.body.phone !== undefined && { phone: req.body.phone }),
        ...(req.body.line1 !== undefined && { line1: req.body.line1 }),
        ...(req.body.line2 !== undefined && { line2: req.body.line2 || null }),
        ...(req.body.city !== undefined && { city: req.body.city }),
        ...(req.body.state !== undefined && { state: req.body.state }),
        ...(req.body.pincode !== undefined && { pincode: req.body.pincode }),
        ...(req.body.isDefault !== undefined && { isDefault: req.body.isDefault }),
      },
    });

    return tx.address.findFirst({
      where: { id: addressId, userId },
      select: addressSelect,
    });
  });

  res.status(200).json({
    success: true,
    message: "Address updated successfully",
    data: { address },
  });
});

export const toggleDefaultAddress = asyncHandler(async (req, res) => {
  const userId = req.user.id;
  const { addressId } = req.params;

  const { address, nextDefault } = await prisma.$transaction(async (tx) => {
    const existing = await tx.address.findFirst({
      where: { id: addressId, userId },
    });

    if (!existing) {
      throw new ApiError(404, "Address not found.");
    }

    const targetDefault =
      typeof req.body?.isDefault === "boolean" ? req.body.isDefault : !existing.isDefault;

    if (targetDefault) {
      await tx.address.updateMany({
        where: { userId, isDefault: true },
        data: { isDefault: false },
      });
    }

    await tx.address.updateMany({
      where: { id: addressId, userId },
      data: { isDefault: targetDefault },
    });

    const updated = await tx.address.findFirst({
      where: { id: addressId, userId },
      select: addressSelect,
    });

    return { address: updated, nextDefault: targetDefault };
  });

  res.status(200).json({
    success: true,
    message: nextDefault
      ? "Address set as default"
      : "Address removed as default",
    data: { address },
  });
});

export const deleteAddress = asyncHandler(async (req, res) => {
  const userId = req.user.id;
  const { addressId } = req.params;

  await prisma.$transaction(async (tx) => {
    const existing = await tx.address.findFirst({
      where: { id: addressId, userId },
    });

    if (!existing) {
      throw new ApiError(404, "Address not found.");
    }

    await tx.address.deleteMany({
      where: { id: addressId, userId },
    });

    if (existing.isDefault) {
      const fallback = await tx.address.findFirst({
        where: { userId },
        orderBy: { createdAt: "desc" },
      });

      if (fallback) {
        await tx.address.updateMany({
          where: { id: fallback.id, userId },
          data: { isDefault: true },
        });
      }
    }
  });

  res.status(200).json({
    success: true,
    message: "Address deleted successfully",
    data: null,
  });
});