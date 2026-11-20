import express from "express";
import cors from "cors";
import helmet from "helmet";
import cookieParser from "cookie-parser";
import { config } from "./config.js";
import { pool, one } from "./db.js";
import { errorHandler, assert } from "./lib/errors.js";
import { authRouter } from "./modules/auth/routes.js";
import { catalogRouter, cartRouter } from "./modules/catalog/routes.js";
import { orderRouter } from "./modules/orders/routes.js";
import { adminRouter } from "./modules/admin/routes.js";
import { inventoryRouter } from "./modules/inventory/routes.js";
import { reportsRouter } from "./modules/reports/routes.js";
export const app = express();
app.disable("x-powered-by");
app.set("trust proxy", 1);
app.use(helmet({ crossOriginResourcePolicy: { policy: "cross-origin" } }));
app.use(
  cors({
    origin: (origin, cb) =>
      cb(null, !origin || config.origins.includes(origin)),
    credentials: true,
  }),
);
app.use((req, res, next) => {
  if (!["GET", "HEAD", "OPTIONS"].includes(req.method) && req.headers.origin)
    assert(
      config.origins.includes(req.headers.origin),
      "Nguồn gửi yêu cầu không được phép.",
      403,
    );
  next();
});
app.use(express.json({ limit: "100kb" }), cookieParser());
app.use("/api", (req, res, next) => {
  res.set("Cache-Control", "no-store");
  next();
});
app.get("/api/health", async (req, res) => {
  await pool.query("SELECT 1");
  res.json({ ok: true, service: "jordan-api" });
});
app.use("/api/auth", authRouter);
app.use("/api", catalogRouter);
app.use("/api/cart", cartRouter);
app.use("/api/orders", orderRouter);
app.use("/api/admin", adminRouter);
app.use("/api/admin/inventory", inventoryRouter);
app.use("/api/admin/reports", reportsRouter);
app.get("/api/media/:id", async (req, res) => {
  const m = await one(pool, "SELECT * FROM media WHERE id=$1", [req.params.id]);
  assert(m, "Không tìm thấy ảnh.", 404);
  res
    .set({
      "Content-Type": m.content_type,
      "Cache-Control": "public,max-age=31536000,immutable",
    })
    .send(m.data);
});
app.use((req, res) =>
  res
    .status(404)
    .json({
      error: { code: "NOT_FOUND", message: "Không tìm thấy tài nguyên." },
    }),
);
app.use(errorHandler);
