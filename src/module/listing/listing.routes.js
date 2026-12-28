import { Router } from "express";
import {
  createListing,
  deleteListing,
  getListingById,
  getListings,
  getMyListings,
  updateListing,
} from "./listing.controller.js";
import { requireAuth } from "../../middleware/requireAuth.js";
import { requireRole } from "../../middleware/requireRole.js";

const router = Router();

router.get("/", getListings);
router.get("/my", requireAuth, requireRole("seller", "admin"), getMyListings);
router.get("/mine", requireAuth, requireRole("seller", "admin"), getMyListings);
router.get("/:id", getListingById);

router.post("/", requireAuth, requireRole("seller", "admin"), createListing);
router.patch("/:id", requireAuth, requireRole("seller", "admin"), updateListing);
router.delete("/:id", requireAuth, requireRole("seller", "admin"), deleteListing);

export default router;