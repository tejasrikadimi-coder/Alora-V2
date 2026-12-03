import { Router } from "express";
import { getDashboard } from "../controllers/adminController.js";
import requireAdmin from "../middlewares/requireAdmin.js";
import verifyToken from "../middlewares/verifyToken.js";

const router = Router();
router.use(verifyToken, requireAdmin);
router.get("/dashboard", getDashboard);

export default router;
