import { z } from "zod";
import { prisma } from "../config/db.js";
import ApiError from "../utils/ApiError.js";
import asyncHandler from "../utils/asyncHandler.js";
import { normalizeIndianPhone } from "./userController.js";

const MAX_ADDRESSES_PER_USER = 10;
const ALLOWED_LABELS = ["Home", "Work", "Other"];

const optionalText = (max, label) =>
  z
    .union([z.string(), z.null()])
    .optional()
    .transform((val, ctx) => {
      if (val === undefined) return undefined;
      if (val === null) return null;
      const trimmed = val.trim();
      if (trimmed.length > max) {
        ctx.addIssue({
          code: "custom",
          message: `${label} must be ${max} characters or fewer.`,
        });
        return z.NEVER;
      }
      return trimmed === "" ? null : trimmed;
    });

const phoneField = z.string().transform((val, ctx) => {
  const normalized = normalizeIndianPhone(val);
  if (!normalized) {
    ctx.addIssue({
      code: "custom",
      message: "Please enter a valid 10-digit Indian mobile number.",
    });
    return z.NEVER;
  }
  return normalized;
});

const addressFieldsSchema = z.object({
  label: z
    .string()
    .trim()
    .refine((val) => ALLOWED_LABELS.includes(val), "Label must be Home, Work, or Other.")
    .optional(),
  fullName: z
    .string()
    .trim()
    .min(2, "Recipient name must be at least 2 characters.")
    .max(100, "Recipient name must be 100 characters or fewer."),
  phone: phoneField,
  addressLine1: z
    .string()
    .trim()
    .min(4, "Address line 1 must be at least 4 characters.")
    .max(200, "Address line 1 must be 200 characters or fewer."),
  addressLine2: optionalText(200, "Address line 2"),
  landmark: optionalText(120, "Landmark"),
  city: z
    .string()
    .trim()
    .min(2, "City must be at least 2 characters.")
    .max(80, "City must be 80 characters or fewer."),
  state: z
    .string()
    .trim()
    .min(2, "Please select a state.")
    .max(80, "State name is too long."),
  postalCode: z
    .string()
    .trim()
    .regex(/^[1-9]\d{5}$/, "Please enter a valid 6-digit Indian PIN code."),
  country: z.string().trim().min(2).max(60).optional(),
  isDefault: z.boolean().optional(),
});

const updateAddressSchema = addressFieldsSchema
  .partial()
  .refine((data) => Object.values(data).some((val) => val !== undefined), {
    message: "Please provide at least one field to update.",
  });

const sortAddresses = [{ isDefault: "desc" }, { updatedAt: "desc" }];

export const listAddresses = asyncHandler(async (req, res) => {
  const addresses = await prisma.address.findMany({
    where: { userId: req.user.id },
    orderBy: sortAddresses,
  });

  res.status(200).json({
    success: true,
    message: "Addresses fetched successfully.",
    data: { addresses },
  });
});

export const createAddress = asyncHandler(async (req, res) => {
  const parsed = addressFieldsSchema.safeParse(req.body ?? {});
  if (!parsed.success) {
    const message = parsed.error.issues.map((issue) => issue.message).join(", ");
    throw new ApiError(400, message);
  }

  const data = parsed.data;

  const result = await prisma.$transaction(async (tx) => {
    const existingCount = await tx.address.count({ where: { userId: req.user.id } });
    if (existingCount >= MAX_ADDRESSES_PER_USER) {
      throw new ApiError(
        400,
        `You can save up to ${MAX_ADDRESSES_PER_USER} shipping addresses. Please delete one to add a new address.`
      );
    }

    const makeDefault = existingCount === 0 || Boolean(data.isDefault);
    if (makeDefault) {
      await tx.address.updateMany({
        where: { userId: req.user.id, isDefault: true },
        data: { isDefault: false },
      });
    }

    const address = await tx.address.create({
      data: {
        userId: req.user.id,
        label: data.label || "Home",
        fullName: data.fullName,
        phone: data.phone,
        addressLine1: data.addressLine1,
        addressLine2: data.addressLine2 ?? null,
        landmark: data.landmark ?? null,
        city: data.city,
        state: data.state,
        postalCode: data.postalCode,
        country: data.country || "India",
        isDefault: makeDefault,
      },
    });

    const addresses = await tx.address.findMany({
      where: { userId: req.user.id },
      orderBy: sortAddresses,
    });

    return { address, addresses };
  });

  res.status(201).json({
    success: true,
    message: "Address added successfully.",
    data: result,
  });
});

export const updateAddress = asyncHandler(async (req, res) => {
  const addressId = req.params.id?.trim();
  if (!addressId) {
    throw new ApiError(400, "Address ID is required.");
  }

  const parsed = updateAddressSchema.safeParse(req.body ?? {});
  if (!parsed.success) {
    const message = parsed.error.issues.map((issue) => issue.message).join(", ");
    throw new ApiError(400, message);
  }

  const data = parsed.data;

  const result = await prisma.$transaction(async (tx) => {
    const existing = await tx.address.findFirst({
      where: { id: addressId, userId: req.user.id },
    });
    if (!existing) {
      throw new ApiError(404, "Address not found.");
    }

    const totalCount = await tx.address.count({ where: { userId: req.user.id } });
    let nextDefault = existing.isDefault;

    if (data.isDefault === true) {
      await tx.address.updateMany({
        where: { userId: req.user.id, id: { not: addressId }, isDefault: true },
        data: { isDefault: false },
      });
      nextDefault = true;
    } else if (data.isDefault === false && existing.isDefault) {
      if (totalCount === 1) {
        nextDefault = true;
      } else {
        const replacement = await tx.address.findFirst({
          where: { userId: req.user.id, id: { not: addressId } },
          orderBy: { updatedAt: "desc" },
          select: { id: true },
        });
        if (replacement) {
          await tx.address.update({
            where: { id: replacement.id },
            data: { isDefault: true },
          });
        }
        nextDefault = false;
      }
    }

    const updateData = { isDefault: nextDefault };
    for (const key of [
      "label",
      "fullName",
      "phone",
      "addressLine1",
      "addressLine2",
      "landmark",
      "city",
      "state",
      "postalCode",
      "country",
    ]) {
      if (data[key] !== undefined) updateData[key] = data[key];
    }

    const address = await tx.address.update({
      where: { id: addressId },
      data: updateData,
    });

    const addresses = await tx.address.findMany({
      where: { userId: req.user.id },
      orderBy: sortAddresses,
    });

    return { address, addresses };
  });

  res.status(200).json({
    success: true,
    message: "Address updated successfully.",
    data: result,
  });
});

export const setDefaultAddress = asyncHandler(async (req, res) => {
  const addressId = req.params.id?.trim();
  if (!addressId) {
    throw new ApiError(400, "Address ID is required.");
  }

  const result = await prisma.$transaction(async (tx) => {
    const existing = await tx.address.findFirst({
      where: { id: addressId, userId: req.user.id },
    });
    if (!existing) {
      throw new ApiError(404, "Address not found.");
    }

    await tx.address.updateMany({
      where: { userId: req.user.id, id: { not: addressId }, isDefault: true },
      data: { isDefault: false },
    });

    const address = await tx.address.update({
      where: { id: addressId },
      data: { isDefault: true },
    });

    const addresses = await tx.address.findMany({
      where: { userId: req.user.id },
      orderBy: sortAddresses,
    });

    return { address, addresses };
  });

  res.status(200).json({
    success: true,
    message: "Default shipping address updated.",
    data: result,
  });
});

export const deleteAddress = asyncHandler(async (req, res) => {
  const addressId = req.params.id?.trim();
  if (!addressId) {
    throw new ApiError(400, "Address ID is required.");
  }

  const result = await prisma.$transaction(async (tx) => {
    const existing = await tx.address.findFirst({
      where: { id: addressId, userId: req.user.id },
    });
    if (!existing) {
      throw new ApiError(404, "Address not found.");
    }

    await tx.address.delete({ where: { id: addressId } });

    if (existing.isDefault) {
      const nextDefault = await tx.address.findFirst({
        where: { userId: req.user.id },
        orderBy: { updatedAt: "desc" },
        select: { id: true },
      });
      if (nextDefault) {
        await tx.address.update({
          where: { id: nextDefault.id },
          data: { isDefault: true },
        });
      }
    }

    const addresses = await tx.address.findMany({
      where: { userId: req.user.id },
      orderBy: sortAddresses,
    });

    return { deletedId: addressId, addresses };
  });

  res.status(200).json({
    success: true,
    message: "Address deleted successfully.",
    data: result,
  });
});