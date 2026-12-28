import { Router } from "express";
import {
  getMyProfile,
  updateMyProfile,
  becomeSeller,
  getSellerApplications,
  reviewSellerApplication,
} from "./user.controller.js";
import { requireAuth } from "../../middleware/requireAuth.js";

const router = Router();

router.get("/me", requireAuth, getMyProfile);
router.patch("/me", requireAuth, updateMyProfile);
router.post("/become-seller", requireAuth, becomeSeller);

// Admin seller approval endpoints
router.get("/seller-applications", requireAuth, getSellerApplications);
router.patch("/:id/seller-status", requireAuth, reviewSellerApplication);

export default router;