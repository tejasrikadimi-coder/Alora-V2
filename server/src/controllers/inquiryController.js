import { z } from "zod";
import { prisma } from "../config/db.js";
import ApiError from "../utils/ApiError.js";
import { uploadImageBuffer, deleteImageByUrl } from "../config/cloudinary.js";

const createInquirySchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(100),
  email: z.string().trim().email("Please provide a valid email address"),
  phone: z
    .string()
    .trim()
    .regex(/^[0-9+\-\s()]{8,15}$/, "Please provide a valid phone number")
    .optional()
    .or(z.literal("")),
  jewelryType: z.string().trim().max(80).optional(),
  metalType: z.string().trim().max(80).optional(),
  budget: z.string().trim().max(80).optional(),
  occasion: z.string().trim().max(100).optional(),
  description: z
    .string()
    .trim()
    .min(10, "Please describe your custom jewelry request in at least 10 characters")
    .max(2000),
});

export const createInquiry = async (req, res, next) => {
  let uploadedImageUrl = null;

  try {
    const parsed = createInquirySchema.safeParse(req.body);
    if (!parsed.success) {
      const message = parsed.error.issues.map((issue) => issue.message).join(", ");
      throw new ApiError(400, message);
    }

    if (req.file?.buffer) {
      const uploadResult = await uploadImageBuffer(req.file.buffer, {
        folder: "alora/inquiries",
      });
      uploadedImageUrl =
        typeof uploadResult === "string" ? uploadResult : uploadResult.secure_url;
    }

    const inquiry = await prisma.inquiry.create({
      data: {
        userId: req.user?.id ?? null,
        name: parsed.data.name,
        email: parsed.data.email,
        phone: parsed.data.phone || null,
        jewelryType: parsed.data.jewelryType || null,
        metalType: parsed.data.metalType || null,
        budget: parsed.data.budget || null,
        occasion: parsed.data.occasion || null,
        description: parsed.data.description,
        referenceImageUrl: uploadedImageUrl,
      },
    });

    return res.status(201).json({
      success: true,
      message: "Custom jewelry inquiry submitted successfully.",
      data: { inquiry },
    });
  } catch (error) {
    if (uploadedImageUrl) {
      await deleteImageByUrl(uploadedImageUrl).catch(() => {});
    }
    return next(error);
  }
};