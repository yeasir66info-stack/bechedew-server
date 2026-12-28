import { Router } from "express";
import {
  cancelOrder,
  checkoutOrder,
  createOrder,
  getMyOrders,
  getOrderById,
  getSellerOrders,
  updateOrderStatus,
} from "./order.controller.js";
import { requireAuth } from "../../middleware/requireAuth.js";
import { requireRole } from "../../middleware/requireRole.js";

const router = Router();

router.post("/", requireAuth, createOrder);
router.post("/checkout", requireAuth, checkoutOrder);
router.get("/my", requireAuth, getMyOrders);
router.get("/seller", requireAuth, requireRole("seller", "admin"), getSellerOrders);
router.get("/:id", requireAuth, getOrderById);
router.patch("/:id/status", requireAuth, requireRole("seller", "admin"), updateOrderStatus);
router.patch("/:id/cancel", requireAuth, cancelOrder);

export default router;