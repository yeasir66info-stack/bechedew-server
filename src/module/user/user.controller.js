import { User } from "./user.model.js";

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