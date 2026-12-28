import mongoose from "mongoose";
import { Order } from "./order.model.js";
import { Listing } from "../listing/listing.model.js";

const isValidId = (id) => mongoose.Types.ObjectId.isValid(id);
const PURCHASABLE_STATUSES = ["active", "approved"];

const ALLOWED_STATUS_TRANSITIONS = {
  pending: ["confirmed", "cancelled"],
  confirmed: ["shipped", "cancelled"],
  shipped: ["delivered"],
  delivered: [],
  cancelled: [],
};

export const createOrder = async (req, res, next) => {
  try {
    const { listingId, paymentProvider = "stripe" } = req.body;

    if (!listingId || !isValidId(listingId)) {
      return res.status(400).json({
        success: false,
        message: "Valid listingId is required",
      });
    }

    const listing = await Listing.findById(listingId);
    if (!listing) {
      return res.status(404).json({ success: false, message: "Listing not found" });
    }

    if (!PURCHASABLE_STATUSES.includes(listing.status)) {
      return res.status(409).json({
        success: false,
        message: `Listing is currently ${listing.status}`,
      });
    }

    if (listing.sellerId.toString() === req.user._id.toString()) {
      return res.status(400).json({
        success: false,
        message: "You cannot buy your own listing",
      });
    }

    const order = await Order.create({
      listingId: listing._id,
      buyerId: req.user._id,
      sellerId: listing.sellerId,
      amount: listing.price,
      currency: listing.currency || "BDT",
      status: "pending",
      paymentProvider: paymentProvider === "manual" ? "manual" : "stripe",
    });

    return res.status(201).json({
      success: true,
      order,
    });
  } catch (error) {
    return next(error);
  }
};

export const checkoutOrder = async (req, res, next) => {
  try {
    const { listingId, paymentProvider = "stripe" } = req.body;

    if (!listingId || !isValidId(listingId)) {
      return res.status(400).json({
        success: false,
        message: "Valid listingId is required",
      });
    }

    const listing = await Listing.findById(listingId);
    if (!listing) {
      return res.status(404).json({ success: false, message: "Listing not found" });
    }

    if (!PURCHASABLE_STATUSES.includes(listing.status)) {
      return res.status(409).json({
        success: false,
        message: `Listing is currently ${listing.status}`,
      });
    }

    if (listing.sellerId.toString() === req.user._id.toString()) {
      return res.status(400).json({
        success: false,
        message: "You cannot buy your own listing",
      });
    }

    const order = await Order.create({
      listingId: listing._id,
      buyerId: req.user._id,
      sellerId: listing.sellerId,
      amount: listing.price,
      currency: listing.currency || "BDT",
      status: "pending",
      paymentProvider: paymentProvider === "manual" ? "manual" : "stripe",
    });

    return res.status(201).json({
      success: true,
      order,
      checkoutUrl: null,
    });
  } catch (error) {
    return next(error);
  }
};

export const getMyOrders = async (req, res, next) => {
  try {
    const orders = await Order.find({ buyerId: req.user._id })
      .populate("listingId", "title price currency images status")
      .populate("sellerId", "name email")
      .sort({ createdAt: -1 });

    return res.status(200).json({ success: true, orders });
  } catch (error) {
    return next(error);
  }
};

export const getSellerOrders = async (req, res, next) => {
  try {
    const orders = await Order.find({ sellerId: req.user._id })
      .populate("listingId", "title price currency images status")
      .populate("buyerId", "name email")
      .sort({ createdAt: -1 });

    return res.status(200).json({ success: true, orders });
  } catch (error) {
    return next(error);
  }
};

export const getOrderById = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!isValidId(id)) {
      return res.status(400).json({ success: false, message: "Invalid order ID" });
    }

    const order = await Order.findById(id)
      .populate("listingId", "title price currency images status")
      .populate("buyerId", "name email")
      .populate("sellerId", "name email");

    if (!order) {
      return res.status(404).json({ success: false, message: "Order not found" });
    }

    const userId = req.user._id.toString();
    const isParticipant =
      order.buyerId._id.toString() === userId || order.sellerId._id.toString() === userId;
    const isAdmin = req.user.role === "admin";

    if (!isParticipant && !isAdmin) {
      return res.status(403).json({ success: false, message: "Access denied" });
    }

    return res.status(200).json({ success: true, order });
  } catch (error) {
    return next(error);
  }
};

export const updateOrderStatus = async (req, res, next) => {
  try {
    const { id } = req.params;
    const nextStatus = String(req.body?.status || "").toLowerCase().trim();

    if (!isValidId(id)) {
      return res.status(400).json({ success: false, message: "Invalid order ID" });
    }

    const validTargets = ["confirmed", "shipped", "delivered", "cancelled"];
    if (!validTargets.includes(nextStatus)) {
      return res.status(400).json({
        success: false,
        message: "Invalid status value",
      });
    }

    const order = await Order.findById(id);
    if (!order) {
      return res.status(404).json({ success: false, message: "Order not found" });
    }

    const isSeller = order.sellerId.toString() === req.user._id.toString();
    const isAdmin = req.user.role === "admin";
    if (!isSeller && !isAdmin) {
      return res.status(403).json({ success: false, message: "Access denied" });
    }

    const allowedNext = ALLOWED_STATUS_TRANSITIONS[order.status] || [];
    if (!allowedNext.includes(nextStatus)) {
      return res.status(400).json({
        success: false,
        message: `Cannot change order status from "${order.status}" to "${nextStatus}"`,
      });
    }

    order.status = nextStatus;
    await order.save();

    if (nextStatus === "delivered") {
      await Listing.findByIdAndUpdate(order.listingId, { status: "sold" });
    }

    const populated = await Order.findById(order._id)
      .populate("listingId", "title price currency images status")
      .populate("buyerId", "name email")
      .populate("sellerId", "name email");

    return res.status(200).json({ success: true, order: populated });
  } catch (error) {
    return next(error);
  }
};

export const cancelOrder = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!isValidId(id)) {
      return res.status(400).json({ success: false, message: "Invalid order ID" });
    }

    const order = await Order.findById(id);
    if (!order) {
      return res.status(404).json({ success: false, message: "Order not found" });
    }

    const isBuyer = order.buyerId.toString() === req.user._id.toString();
    const isAdmin = req.user.role === "admin";

    if (!isBuyer && !isAdmin) {
      return res.status(403).json({ success: false, message: "Access denied" });
    }

    if (order.status !== "pending") {
      return res.status(400).json({
        success: false,
        message: `Cannot cancel an order with status "${order.status}"`,
      });
    }

    order.status = "cancelled";
    await order.save();

    return res.status(200).json({ success: true, order });
  } catch (error) {
    return next(error);
  }
};