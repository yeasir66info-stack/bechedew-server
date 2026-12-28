import mongoose from "mongoose";
import { Listing } from "./listing.model.js";

const isValidId = (id) => mongoose.Types.ObjectId.isValid(id);

const escapeRegex = (value = "") =>
  String(value).trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const buildSort = (sort) => {
  switch (sort) {
    case "price_asc":
    case "price-asc":
      return { price: 1, createdAt: -1 };
    case "price_desc":
    case "price-desc":
      return { price: -1, createdAt: -1 };
    case "views":
    case "popular":
      return { views: -1, createdAt: -1 };
    case "newest":
    default:
      return { createdAt: -1 };
  }
};

export const createListing = async (req, res, next) => {
  try {
    const {
      title,
      description,
      price,
      currency,
      category,
      condition,
      location,
      images,
    } = req.body;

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

    const cleanImages = Array.isArray(images)
      ? images.map((img) => String(img).trim()).filter(Boolean)
      : [];

    // Sellers require admin approval before public visibility
    const initialStatus = req.user?.role === "admin" ? "approved" : "pending";

    const listing = await Listing.create({
      title: String(title).trim(),
      description: String(description).trim(),
      price: numericPrice,
      currency: currency ? String(currency).trim().toUpperCase() : "BDT",
      category: String(category).trim().toLowerCase(),
      condition: condition ? String(condition).trim().toLowerCase() : "used",
      location: location ? String(location).trim() : "",
      images: cleanImages,
      status: initialStatus,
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
      search,
      category,
      condition,
      location,
      status = "approved",
      minPrice,
      maxPrice,
      sellerId,
      sort = "newest",
      page = 1,
      limit = 12,
    } = req.query;

    const filter = {};

    if (status && String(status).toLowerCase() !== "all") {
      const normalizedStatus = String(status).trim().toLowerCase();
      if (normalizedStatus === "approved" || normalizedStatus === "active") {
        filter.status = { $in: ["approved", "active"] };
      } else {
        filter.status = normalizedStatus;
      }
    }

    if (category && String(category).toLowerCase() !== "all") {
      filter.category = String(category).trim().toLowerCase();
    }

    if (condition && String(condition).toLowerCase() !== "all") {
      filter.condition = String(condition).trim().toLowerCase();
    }

    if (location && String(location).trim()) {
      filter.location = new RegExp(escapeRegex(location), "i");
    }

    if (sellerId && isValidId(sellerId)) {
      filter.sellerId = sellerId;
    }

    const priceFilter = {};
    if (minPrice !== undefined && minPrice !== "" && !Number.isNaN(Number(minPrice))) {
      priceFilter.$gte = Number(minPrice);
    }
    if (maxPrice !== undefined && maxPrice !== "" && !Number.isNaN(Number(maxPrice))) {
      priceFilter.$lte = Number(maxPrice);
    }
    if (Object.keys(priceFilter).length > 0) {
      filter.price = priceFilter;
    }

    const queryText = q || search;
    if (queryText && String(queryText).trim()) {
      const regex = new RegExp(escapeRegex(queryText), "i");
      filter.$or = [
        { title: regex },
        { description: regex },
        { category: regex },
        { location: regex },
      ];
    }

    const safePage = Math.max(1, Number(page) || 1);
    const safeLimit = Math.min(50, Math.max(1, Number(limit) || 12));
    const skip = (safePage - 1) * safeLimit;

    const [listings, total] = await Promise.all([
      Listing.find(filter)
        .populate("sellerId", "name avatarUrl role businessName")
        .sort(buildSort(sort))
        .skip(skip)
        .limit(safeLimit)
        .lean(),
      Listing.countDocuments(filter),
    ]);

    return res.status(200).json({
      success: true,
      listings,
      pagination: {
        total,
        page: safePage,
        limit: safeLimit,
        totalPages: Math.max(1, Math.ceil(total / safeLimit)),
      },
    });
  } catch (error) {
    return next(error);
  }
};

export const getMyListings = async (req, res, next) => {
  try {
    const listings = await Listing.find({ sellerId: req.user._id })
      .sort({ createdAt: -1 })
      .lean();

    return res.status(200).json({
      success: true,
      listings,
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

    const listing = await Listing.findByIdAndUpdate(
      id,
      { $inc: { views: 1 } },
      { new: true }
    ).populate("sellerId", "name avatarUrl role phone businessName");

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
        } else if (key === "condition") {
          listing.condition = String(req.body.condition).trim().toLowerCase();
        } else if (key === "currency") {
          listing.currency = String(req.body.currency).trim().toUpperCase();
        } else if (key === "images") {
          listing.images = Array.isArray(req.body.images)
            ? req.body.images.map((img) => String(img).trim()).filter(Boolean)
            : listing.images;
        } else {
          listing[key] = req.body[key];
        }
      }
    }

    if (req.body.status !== undefined) {
      if (!isAdmin) {
        return res.status(403).json({
          success: false,
          message: "Only admins can change listing approval status",
        });
      }
      listing.status = String(req.body.status).trim().toLowerCase();
    } else if (isOwner && !isAdmin && listing.status === "approved") {
      // Re-queue edited approved listings for moderation if needed
      listing.status = "pending";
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