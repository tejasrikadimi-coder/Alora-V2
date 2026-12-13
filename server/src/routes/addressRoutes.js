import { Router } from "express";
import {
  createAddress,
  deleteAddress,
  listAddresses,
  setDefaultAddress,
  updateAddress,
} from "../controllers/addressController.js";
import verifyToken from "../middlewares/verifyToken.js";

const router = Router();

router.use(verifyToken);

router.get("/", listAddresses);
router.post("/", createAddress);
router.put("/:id", updateAddress);
router.patch("/:id", updateAddress);
router.patch("/:id/default", setDefaultAddress);
router.delete("/:id", deleteAddress);

export default router;