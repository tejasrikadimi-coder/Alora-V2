import { Router } from "express";
import {
    getWishlist,
    toggleWishlistItem,
} from "../controllers/wishlistController.js";
import verifyToken from "../middlewares/verifyToken.js";    
const router = Router();

router.use(verifyToken);
router.get("/", getWishlist);
router.post("/toggle", toggleWishlistItem);
router.post("/toggle/:productId", toggleWishlistItem);
export default router;  