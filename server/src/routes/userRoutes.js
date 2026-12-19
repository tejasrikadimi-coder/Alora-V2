import { Router } from "express";
import { getProfile, updateProfile } from "../controllers/userController.js";
import { z } from "zod";
import {
  createAddress,
  deleteAddress,
  getMyAddresses,
  getMyProfile,
  toggleDefaultAddress,
  updateAddress,
} from "../controllers/userController.js";
import validateRequest from "../middlewares/validateRequest.js";
import verifyToken from "../middlewares/verifyToken.js";

const router = Router();

router.use(verifyToken);

router.get("/profile", getProfile);
router.patch("/profile", updateProfile);
router.put("/profile", updateProfile);
const createAddressSchema = z.object({
  label: z.string().trim().min(1, "Label cannot be empty.").max(30).optional(),
  fullName: z.string().trim().min(2, "Full name is required.").max(100),
  phone: z
    .string()
    .trim()
    .regex(/^(\+91[-\s]?)?[6-9]\d{9}$/, "Enter a valid 10-digit Indian mobile number."),
  line1: z.string().trim().min(3, "Address line 1 is required.").max(200),
  line2: z.string().trim().max(200).optional().nullable(),
  city: z.string().trim().min(2, "City is required.").max(80),
  state: z.string().trim().min(2, "State is required.").max(80),
  pincode: z.string().trim().regex(/^\d{6}$/, "Enter a valid 6-digit PIN code."),
  isDefault: z.boolean().optional(),
});

const updateAddressSchema = createAddressSchema.partial();

const toggleDefaultSchema = z
  .object({
    isDefault: z.boolean().optional(),
  })
  .optional()
  .default({});

router.use(verifyToken);

router.get("/me", getMyProfile);
router.get("/me/addresses", getMyAddresses);
router.post("/me/addresses", validateRequest(createAddressSchema), createAddress);
router.patch("/me/addresses/:addressId", validateRequest(updateAddressSchema), updateAddress);
router.put("/me/addresses/:addressId", validateRequest(updateAddressSchema), updateAddress);
router.patch(
  "/me/addresses/:addressId/default",
  validateRequest(toggleDefaultSchema),
  toggleDefaultAddress
);
router.delete("/me/addresses/:addressId", deleteAddress);

export default router;