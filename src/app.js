import express from "express";
import cors from "cors";
import healthRoutes from "./module/health/health.routes.js";
import authRoutes from "./module/auth/auth.routes.js";
import userRoutes from "./module/user/user.routes.js";
import categoryRoutes from "./module/category/category.routes.js";
import listingRoutes from "./module/listing/listing.routes.js";
import orderRoutes from "./module/order/order.routes.js";
import adminRoutes from "./module/admin/admin.routes.js";
import { notFound } from "./middleware/notFound.js";
import { errorHandler } from "./middleware/errorHandler.js";

const app = express();

app.use(
  cors({
    origin: process.env.CLIENT_URL || "http://localhost:3000",
    credentials: true,
  })
);
app.use(express.json({ limit: "10mb" }));

app.use("/api/health", healthRoutes);
app.use("/api/auth", authRoutes);
app.use("/api/users", userRoutes);
app.use("/api/categories", categoryRoutes);
app.use("/api/listings", listingRoutes);
app.use("/api/orders", orderRoutes);
app.use("/api/admin", adminRoutes);

app.use(notFound);
app.use(errorHandler);

export default app;