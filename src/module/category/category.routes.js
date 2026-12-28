import { Router } from "express";
import { getCategories, createCategory } from "./category.controller.js";
import { requireAuth } from "../../middleware/requireAuth.js";
import { requireRole } from "../../middleware/requireRole.js";

const router = Router();

router.get("/", getCategories);
router.post("/", requireAuth, requireRole("admin"), createCategory);

export default router;