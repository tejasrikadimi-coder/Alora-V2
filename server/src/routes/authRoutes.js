import { Router } from "express";
import {
  getCurrentUser,
  googleLogin,
  login,
  logout,
  refresh,
  register,
} from "../controllers/authController.js";
import verifyToken from "../middlewares/verifyToken.js";

const router = Router();

router.post("/register", register);
router.post("/login", login);
router.post("/refresh", refresh);
router.post("/logout", logout);
router.post("/google", googleLogin);
router.get("/me", verifyToken, getCurrentUser);

export default router;