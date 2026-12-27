import mongoose from "mongoose";
import { Listing } from "./listing.model.js";

const isValidId = (id) => mongoose.Types.ObjectId.isValid(id);

export const createListing = async (req, res, next) => {
  try {
    const { title, description, price, currency, category, condition, location, images } = req.body;

    if (!title || !description || price === undefined || !category) {
      return res.status(400).json({
        success: false,
        message: "Title, description, price, and category are required",
      });
    }

    const numericPrice = Number(price);
    if (Number.isNaN(numericPrice) || numericPrice < 0) {
      return res.status(400).json({
        success: false,
        message: "Price must be a valid non-negative number",
      });
    }

    const listing = await Listing.create({
      title: String(title).trim(),
      description: String(description).trim(),
      price: numericPrice,
      currency: currency ? String(currency).trim().toUpperCase() : "BDT",
      category: String(category).trim().toLowerCase(),
      condition: condition || "used",
      location: location ? String(location).trim() : "",
      images: Array.isArray(images) ? images : [],
      sellerId: req.user._id,
    });

    return res.status(201).json({
      success: true,
      listing,
    });
  } catch (error) {
    return next(error);
  }
};

export const getListings = async (req, res, next) => {
  try {
    const {
      q,
      category,
      condition,
      status = "active",
      minPrice,
      maxPrice,
      sellerId,
      page = 1,
      limit = 12,
    } = req.query;

    const filter = {};

    if (status && status !== "all") {
      filter.status = String(status).trim();
    }
    if (category) {
      filter.category = String(category).trim().toLowerCase();
    }
    if (condition) {
      filter.condition = String(condition).trim();
    }
    if (sellerId && isValidId(sellerId)) {
      filter.sellerId = sellerId;
    }

    if (minPrice !== undefined || maxPrice !== undefined) {
      filter.price = {};
      if (minPrice !== undefined && !Number.isNaN(Number(minPrice))) {
        filter.price.$gte = Number(minPrice);
      }
      if (maxPrice !== undefined && !Number.isNaN(Number(maxPrice))) {
        filter.price.$lte = Number(maxPrice);
      }
    }

    if (q && String(q).trim()) {
      const escaped = String(q).trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const regex = new RegExp(escaped, "i");
      filter.$or = [{ title: regex }, { description: regex }, { category: regex }];
    }

    const safePage = Math.max(1, Number(page) || 1);
    const safeLimit = Math.min(50, Math.max(1, Number(limit) || 12));
    const skip = (safePage - 1) * safeLimit;

    const [listings, total] = await Promise.all([
      Listing.find(filter)
        .populate("sellerId", "name avatarUrl role")
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(safeLimit),
      Listing.countDocuments(filter),
    ]);

    return res.status(200).json({
      success: true,
      listings,
      pagination: {
        total,
        page: safePage,
        limit: safeLimit,
        totalPages: Math.ceil(total / safeLimit),
      },
    });
  } catch (error) {
    return next(error);
  }
};

export const getListingById = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!isValidId(id)) {
      return res.status(400).json({ success: false, message: "Invalid listing ID" });
    }

    const listing = await Listing.findById(id).populate("sellerId", "name avatarUrl role phone");
    if (!listing) {
      return res.status(404).json({ success: false, message: "Listing not found" });
    }

    return res.status(200).json({ success: true, listing });
  } catch (error) {
    return next(error);
  }
};

export const updateListing = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!isValidId(id)) {
      return res.status(400).json({ success: false, message: "Invalid listing ID" });
    }

    const listing = await Listing.findById(id);
    if (!listing) {
      return res.status(404).json({ success: false, message: "Listing not found" });
    }

    const isOwner = listing.sellerId.toString() === req.user._id.toString();
    const isAdmin = req.user.role === "admin";
    if (!isOwner && !isAdmin) {
      return res.status(403).json({
        success: false,
        message: "You can only update your own listings",
      });
    }

    const allowedFields = [
      "title",
      "description",
      "price",
      "currency",
      "category",
      "condition",
      "location",
      "images",
      "status",
    ];

    for (const key of allowedFields) {
      if (req.body[key] !== undefined) {
        if (key === "price") {
          const numericPrice = Number(req.body.price);
          if (Number.isNaN(numericPrice) || numericPrice < 0) {
            return res.status(400).json({ success: false, message: "Invalid price" });
          }
          listing.price = numericPrice;
        } else if (key === "category") {
          listing.category = String(req.body.category).trim().toLowerCase();
        } else if (key === "currency") {
          listing.currency = String(req.body.currency).trim().toUpperCase();
        } else {
          listing[key] = req.body[key];
        }
      }
    }

    await listing.save();
    return res.status(200).json({ success: true, listing });
  } catch (error) {
    return next(error);
  }
};

export const deleteListing = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!isValidId(id)) {
      return res.status(400).json({ success: false, message: "Invalid listing ID" });
    }

    const listing = await Listing.findById(id);
    if (!listing) {
      return res.status(404).json({ success: false, message: "Listing not found" });
    }

    const isOwner = listing.sellerId.toString() === req.user._id.toString();
    const isAdmin = req.user.role === "admin";
    if (!isOwner && !isAdmin) {
      return res.status(403).json({
        success: false,
        message: "You can only delete your own listings",
      });
    }

    await listing.deleteOne();
    return res.status(200).json({ success: true, message: "Listing deleted" });
  } catch (error) {
    return next(error);
  }
};