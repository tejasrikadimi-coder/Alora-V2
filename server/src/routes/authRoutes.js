import { Router } from "express";
import { getCurrentUser, login, logout, register } from "../controllers/authController.js";
import verifyToken from "../middlewares/verifyToken.js";

const router = Router();
router.post("/register", register);
router.post("/login", login);
router.get("/me", verifyToken, getCurrentUser);
router.post("/logout", logout);

export default router;
