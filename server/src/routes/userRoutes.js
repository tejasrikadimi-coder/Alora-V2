import { Router } from "express";
import { getProfile, updateProfile } from "../controllers/userController.js";
import verifyToken from "../middlewares/verifyToken.js";

const router = Router();

router.use(verifyToken);

router.get("/profile", getProfile);
router.patch("/profile", updateProfile);
router.put("/profile", updateProfile);

export default router;
