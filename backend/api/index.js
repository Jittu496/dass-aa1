/**
 * Vercel Serverless entry point.
 * Connects to MongoDB on cold start, then exports the Express app.
 *
 * NOTE: Vercel Functions are stateless — file uploads via multer will NOT
 * persist between invocations. For production, move uploads to cloud storage
 * (e.g. Cloudinary, AWS S3) and update the multer config in orderRoutes.js.
 */
import app from "../server.js";
import { connectDB } from "../config/db.js";
import { seedAdmin } from "../utils/seedAdmin.js";

// Connect DB once per cold start (cached by Mongoose connection pool)
connectDB()
    .then(() => seedAdmin())
    .catch((err) => console.error("DB init error:", err.message));

export default app;
