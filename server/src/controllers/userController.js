import { z } from "zod";
import { prisma } from "../config/db.js";
import ApiError from "../utils/ApiError.js";
import asyncHandler from "../utils/asyncHandler.js";

export function normalizeIndianPhone(value) {
  let digits = String(value || "").replace(/\D/g, "");
  if (digits.length === 12 && digits.startsWith("91")) digits = digits.slice(2);
  if (digits.length === 11 && digits.startsWith("0")) digits = digits.slice(1);
  return /^[6-9]\d{9}$/.test(digits) ? digits : null;
}

const USER_PUBLIC_SELECT = {
  id: true,
  name: true,
  email: true,
  phone: true,
  role: true,
  createdAt: true,
  updatedAt: true,
};

const updateProfileSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, "Name must be at least 2 characters.")
      .max(100, "Name must be 100 characters or fewer.")
      .optional(),
    phone: z
      .union([z.string(), z.null()])
      .optional()
      .transform((value, ctx) => {
        if (value === undefined) return undefined;
        if (value === null || value.trim() === "") return null;
        const normalized = normalizeIndianPhone(value);
        if (!normalized) {
          ctx.addIssue({
            code: "custom",
            message: "Please enter a valid 10-digit Indian mobile number.",
          });
          return z.NEVER;
        }
        return normalized;
      }),
  })
  .refine((data) => data.name !== undefined || data.phone !== undefined, {
    message: "Provide at least a name or phone number to update.",
  });

export const getProfile = asyncHandler(async (req, res) => {
  const user = await prisma.user.findUnique({
    where: { id: req.user.id },
    select: {
      ...USER_PUBLIC_SELECT,
      _count: {
        select: {
          addresses: true,
          orders: true,
          wishlistItems: true,
        },
      },
    },
  });

  if (!user) {
    throw new ApiError(404, "User not found.");
  }

  res.status(200).json({
    success: true,
    message: "Profile fetched successfully.",
    data: { user },
  });
});

export const updateProfile = asyncHandler(async (req, res) => {
  const parsed = updateProfileSchema.safeParse(req.body ?? {});
  if (!parsed.success) {
    const message = parsed.error.issues.map((issue) => issue.message).join(", ");
    throw new ApiError(400, message);
  }

  const updateData = {};
  if (parsed.data.name !== undefined) updateData.name = parsed.data.name;
  if (parsed.data.phone !== undefined) updateData.phone = parsed.data.phone;

  const user = await prisma.user.update({
    where: { id: req.user.id },
    data: updateData,
    select: USER_PUBLIC_SELECT,
  });

  res.status(200).json({
    success: true,
    message: "Profile updated successfully.",
    data: { user },
  });
});
