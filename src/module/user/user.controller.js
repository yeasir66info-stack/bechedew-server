import mongoose from "mongoose";
import { User } from "./user.model.js";

const getSellerApplicationModel = () =>
  mongoose.models.SellerApplication || null;

const pickFirst = (obj, keys) => {
  for (const key of keys) {
    const value = obj?.[key];
    if (value !== undefined && value !== null && String(value).trim() !== "") {
      return String(value).trim();
    }
  }
  return "";
};

const isAdmin = (user) => String(user?.role || "").toLowerCase() === "admin";

export const getMyProfile = async (req, res) => {
  return res.status(200).json({
    success: true,
    user: req.user,
  });
};

export const updateMyProfile = async (req, res, next) => {
  try {
    const allowedFields = ["name", "phone", "avatarUrl"];
    const updates = {};

    for (const key of allowedFields) {
      if (req.body[key] !== undefined) {
        updates[key] = String(req.body[key]).trim();
      }
    }

    const updatedUser = await User.findByIdAndUpdate(
      req.user._id,
      { $set: updates },
      { new: true, runValidators: true }
    ).select("-passwordHash");

    return res.status(200).json({
      success: true,
      user: updatedUser,
    });
  } catch (error) {
    return next(error);
  }
};

export const becomeSeller = async (req, res, next) => {
  try {
    const body = req.body || {};

    const shopName = pickFirst(body, [
      "shopName",
      "storeName",
      "businessName",
      "shop_name",
      "store_name",
    ]);
    const phone = pickFirst(body, [
      "phone",
      "contactPhone",
      "contact_phone",
      "mobile",
    ]);
    const pickupArea = pickFirst(body, [
      "pickupArea",
      "address",
      "area",
      "location",
      "pickup_area",
    ]);
    const planToSell = pickFirst(body, [
      "planToSell",
      "note",
      "notes",
      "description",
      "items",
      "plan_to_sell",
    ]);

    if (!shopName || !phone || !pickupArea) {
      return res.status(400).json({
        success: false,
        message: "Shop name, contact phone, and pickup area are required",
        receivedKeys: Object.keys(body),
      });
    }

    const userId = req.user._id;
    const SellerApplication = getSellerApplicationModel();
    let application = null;

    if (SellerApplication) {
      application = await SellerApplication.findOneAndUpdate(
        { userId },
        {
          userId,
          shopName,
          storeName: shopName,
          phone,
          pickupArea,
          address: pickupArea,
          planToSell,
          note: planToSell,
          status: "pending",
        },
        { upsert: true, new: true, setDefaultsOnInsert: true }
      );
    }

    const nextRole =
      req.user.role === "admin" ? "admin" : req.user.role || "buyer";

    const updatedUser = await User.findByIdAndUpdate(
      userId,
      {
        $set: {
          role: nextRole,
          sellerStatus: "pending",
          phone,
          shopName,
          pickupArea,
          planToSell,
        },
      },
      { new: true, runValidators: true }
    ).select("-passwordHash");

    return res.status(201).json({
      success: true,
      message: "Seller application submitted",
      user: updatedUser,
      application,
    });
  } catch (error) {
    return next(error);
  }
};

export const getSellerApplications = async (req, res, next) => {
  try {
    if (!isAdmin(req.user)) {
      return res.status(403).json({
        success: false,
        message: "Admin access required",
      });
    }

    const status = String(req.query.status || "pending").toLowerCase();
    const filter =
      status === "all" ? { sellerStatus: { $ne: "none" } } : { sellerStatus: status };

    const applications = await User.find(filter)
      .select("-passwordHash")
      .sort({ updatedAt: -1 });

    return res.status(200).json({
      success: true,
      count: applications.length,
      applications,
    });
  } catch (error) {
    return next(error);
  }
};

export const reviewSellerApplication = async (req, res, next) => {
  try {
    if (!isAdmin(req.user)) {
      return res.status(403).json({
        success: false,
        message: "Admin access required",
      });
    }

    const { id } = req.params;
    const action = String(req.body?.status || req.body?.action || "").toLowerCase();

    if (!["approved", "rejected", "approve", "reject"].includes(action)) {
      return res.status(400).json({
        success: false,
        message: "Status must be approved or rejected",
      });
    }

    const isApproved = action === "approved" || action === "approve";
    const sellerStatus = isApproved ? "approved" : "rejected";

    const targetUser = await User.findById(id);
    if (!targetUser) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    targetUser.sellerStatus = sellerStatus;
    if (isApproved && targetUser.role !== "admin") {
      targetUser.role = "seller";
    }

    await targetUser.save();

    const safeUser = targetUser.toObject();
    delete safeUser.passwordHash;

    return res.status(200).json({
      success: true,
      message: `Seller application ${sellerStatus}`,
      user: safeUser,
    });
  } catch (error) {
    return next(error);
  }
};