import { User } from "../user/user.model.js";
import { Listing } from "../listing/listing.model.js";

const isAdmin = (user) => String(user?.role || "").toLowerCase() === "admin";

export const getPendingListings = async (req, res, next) => {
  try {
    if (!isAdmin(req.user)) {
      return res.status(403).json({ success: false, message: "Admin access required" });
    }

    const listings = await Listing.find({
      $or: [{ status: "pending" }, { approvalStatus: "pending" }, { isApproved: false }],
    }).sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      listings,
    });
  } catch (error) {
    return next(error);
  }
};

export const reviewListing = async (req, res, next) => {
  try {
    if (!isAdmin(req.user)) {
      return res.status(403).json({ success: false, message: "Admin access required" });
    }

    const { id, decision } = req.params;
    if (!["approve", "reject"].includes(decision)) {
      return res.status(400).json({ success: false, message: "Invalid decision" });
    }

    const isApprove = decision === "approve";
    const listing = await Listing.findByIdAndUpdate(
      id,
      {
        $set: {
          status: isApprove ? "approved" : "rejected",
          approvalStatus: isApprove ? "approved" : "rejected",
          isApproved: isApprove,
        },
      },
      { new: true }
    );

    if (!listing) {
      return res.status(404).json({ success: false, message: "Listing not found" });
    }

    return res.status(200).json({ success: true, listing });
  } catch (error) {
    return next(error);
  }
};

export const getSellers = async (req, res, next) => {
  try {
    if (!isAdmin(req.user)) {
      return res.status(403).json({ success: false, message: "Admin access required" });
    }

    const sellers = await User.find({
      $or: [
        { sellerStatus: { $in: ["pending", "approved", "rejected"] } },
        { role: "seller" },
      ],
    })
      .select("-passwordHash")
      .sort({ updatedAt: -1 });

    return res.status(200).json({
      success: true,
      sellers,
    });
  } catch (error) {
    return next(error);
  }
};

export const reviewSeller = async (req, res, next) => {
  try {
    if (!isAdmin(req.user)) {
      return res.status(403).json({ success: false, message: "Admin access required" });
    }

    const { id, decision } = req.params;
    if (!["approve", "reject"].includes(decision)) {
      return res.status(400).json({ success: false, message: "Invalid decision" });
    }

    const user = await User.findById(id);
    if (!user) {
      return res.status(404).json({ success: false, message: "Seller/User not found" });
    }

    const isApprove = decision === "approve";
    user.sellerStatus = isApprove ? "approved" : "rejected";
    if (isApprove && user.role !== "admin") {
      user.role = "seller";
    }

    await user.save();

    const safeUser = user.toObject();
    delete safeUser.passwordHash;

    return res.status(200).json({ success: true, seller: safeUser });
  } catch (error) {
    return next(error);
  }
};