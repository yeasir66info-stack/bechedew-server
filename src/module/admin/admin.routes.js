import { Router } from "express";
import { requireAuth } from "../../middleware/requireAuth.js";
import {
  getPendingListings,
  reviewListing,
  getSellers,
  reviewSeller,
} from "./admin.controller.js";

const router = Router();

router.get("/listings/pending", requireAuth, getPendingListings);
router.patch("/listings/:id/:decision", requireAuth, reviewListing);

router.get("/sellers", requireAuth, getSellers);
router.patch("/sellers/:id/:decision", requireAuth, reviewSeller);

export default router;