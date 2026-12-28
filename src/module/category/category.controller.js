import { Category } from "./category.model.js";

const toSlug = (text = "") =>
  text
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");

export const getCategories = async (req, res, next) => {
  try {
    const includeInactive = req.query.all === "true";
    const filter = includeInactive ? {} : { isActive: { $ne: false } };

    const categories = await Category.find(filter).sort({ name: 1 }).lean();
    return res.status(200).json({ success: true, categories });
  } catch (err) {
    return next(err);
  }
};

export const createCategory = async (req, res, next) => {
  try {
    const { name, description = "", image = "", isActive = true } = req.body || {};
    if (!name || !name.trim()) {
      return res.status(400).json({ success: false, message: "Category name is required" });
    }

    const slug = toSlug(req.body.slug || name);
    const exists = await Category.findOne({ $or: [{ name: name.trim() }, { slug }] });
    if (exists) {
      return res.status(409).json({ success: false, message: "Category already exists" });
    }

    const category = await Category.create({
      name: name.trim(),
      slug,
      description,
      image,
      isActive: Boolean(isActive),
    });

    return res.status(201).json({ success: true, category });
  } catch (err) {
    return next(err);
  }
};