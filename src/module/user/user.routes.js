import { Router } from "express";
import { getMyProfile, updateMyProfile } from "./user.controller.js";
import { requireAuth } from "../../middleware/requireAuth.js";

const router = Router();

router.get("/me", requireAuth, getMyProfile);
router.patch("/me", requireAuth, updateMyProfile);

export default router;