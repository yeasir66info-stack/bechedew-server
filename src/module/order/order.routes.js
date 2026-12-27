import { Router } from "express";
import {
  cancelOrder,
  createOrder,
  getMyOrders,
  getOrderById,
  getSellerOrders,
} from "./order.controller.js";
import { requireAuth } from "../../middleware/requireAuth.js";
import { requireRole } from "../../middleware/requireRole.js";

const router = Router();

router.post("/", requireAuth, createOrder);
router.get("/my", requireAuth, getMyOrders);
router.get("/seller", requireAuth, requireRole("seller", "admin"), getSellerOrders);
router.get("/:id", requireAuth, getOrderById);
router.patch("/:id/cancel", requireAuth, cancelOrder);

export default router;