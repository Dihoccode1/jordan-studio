import { Router } from "express";
import { z } from "zod";
import { pool, one } from "../../db.js";
import { auth, admin, passwordReady } from "../../middleware/auth.js";
import { assert } from "../../lib/errors.js";
export const reportsRouter = Router();
reportsRouter.use(auth, admin, passwordReady);
reportsRouter.get("/", async (req, res) => {
  const x = z
    .object({
      from: z.iso.date().default("2020-01-01"),
      to: z.iso.date().default("2099-12-31"),
      group: z.enum(["day", "month", "year"]).default("day"),
    })
    .parse(req.query);
  assert(x.from <= x.to, "Khoảng thời gian không hợp lệ.");
  const params = [x.from, x.to];
  const range =
    "o.delivered_at >= $1::date AT TIME ZONE 'Asia/Ho_Chi_Minh' AND o.delivered_at < ($2::date+1) AT TIME ZONE 'Asia/Ho_Chi_Minh'";
  const eligible = `o.status='DELIVERED' AND o.payment_status='PAID' AND ${range}`;
  const summary = await one(
    pool,
    `SELECT count(*)::integer AS delivered_orders,COALESCE(sum(o.subtotal-o.discount),0) AS revenue,COALESCE(sum(o.shipping_fee),0) AS shipping_collected,COALESCE(sum(o.total),0) AS collected FROM orders o WHERE ${eligible}`,
    params,
  );
  const status = (
    await pool.query(
      "SELECT status,count(*)::integer AS count FROM orders GROUP BY status",
    )
  ).rows;
  const series = (
    await pool.query(
      `SELECT to_char(date_trunc('${x.group}',o.delivered_at AT TIME ZONE 'Asia/Ho_Chi_Minh'),'YYYY-MM-DD') AS date,COALESCE(sum(o.subtotal-o.discount),0) AS revenue,count(*)::integer AS orders FROM orders o WHERE ${eligible} GROUP BY 1 ORDER BY 1`,
      params,
    )
  ).rows;
  const bestsellers = (
    await pool.query(
      `SELECT p.id,p.name,p.images,sum(oi.quantity)::integer AS quantity,sum(oi.quantity*oi.unit_price) AS gross_sales FROM order_items oi JOIN orders o ON o.id=oi.order_id JOIN variants v ON v.id=oi.variant_id JOIN products p ON p.id=v.product_id WHERE ${eligible} GROUP BY p.id ORDER BY quantity DESC,p.name LIMIT 10`,
      params,
    )
  ).rows;
  const stock = (
    await pool.query(
      "SELECT p.id,p.name,p.images,sum(v.stock)::integer AS stock,sum(v.reserved)::integer AS reserved FROM products p JOIN variants v ON v.product_id=p.id GROUP BY p.id ORDER BY stock DESC,p.name LIMIT 10",
    )
  ).rows;
  const movements = (
    await pool.query(
      "SELECT v.sku,p.name,v.size,v.color,COALESCE(sum(m.quantity) FILTER(WHERE m.kind IN ('RECEIPT','OPENING')),0) AS received,COALESCE(-sum(m.quantity) FILTER(WHERE m.kind='SALE'),0) AS shipped,COALESCE(sum(m.quantity) FILTER(WHERE m.kind='RETURN'),0) AS returned FROM inventory_movements m JOIN variants v ON v.id=m.variant_id JOIN products p ON p.id=v.product_id WHERE m.created_at >= $1::date AT TIME ZONE 'Asia/Ho_Chi_Minh' AND m.created_at < ($2::date+1) AT TIME ZONE 'Asia/Ho_Chi_Minh' GROUP BY v.id,p.name ORDER BY p.name,v.size",
      params,
    )
  ).rows;
  const alerts = await one(
    pool,
    "SELECT count(*)::integer AS count FROM variants WHERE stock-reserved<=low_stock",
  );
  res.json({
    summary,
    status,
    series,
    bestsellers,
    stock,
    movements,
    low_stock_count: alerts.count,
    definitions: {
      revenue:
        "Tiền hàng sau voucher, không gồm phí vận chuyển; chỉ đơn đã giao và đã thanh toán. Thống kê theo ngày giao tại múi giờ Việt Nam.",
      bestsellers:
        "Xếp hạng theo số lượng đã giao và đã thanh toán; doanh số gộp trước phân bổ voucher.",
    },
  });
});
