import { Router } from "express";
import { z } from "zod";
import { pool, transaction, one } from "../../db.js";
import { auth, passwordReady } from "../../middleware/auth.js";
import { assert } from "../../lib/errors.js";
import {
  quote,
  createOrder,
  orderDetail,
  cancelLocked,
  event,
  expireOrders,
} from "./service.js";
export const orderRouter = Router();
orderRouter.use(auth, passwordReady);
orderRouter.use(async (req, res, next) => {
  await expireOrders();
  next();
});
const checkout = z.object({
  recipient: z.object({
    name: z.string().trim().min(2).max(100),
    phone: z.string().regex(/^0\d{9}$/),
    province: z.string().trim().min(2).max(100),
    ward: z.string().trim().min(2).max(100),
    address: z.string().trim().min(5).max(300),
  }),
  payment_method: z.enum(["COD", "BANK", "GATEWAY"]),
  voucher_code: z.string().trim().max(40).default(""),
  note: z.string().max(500).default(""),
});
orderRouter.post("/quote", async (req, res) => {
  const q = await quote(pool, req.user.id, checkout.parse(req.body));
  res.json({
    subtotal: q.subtotal,
    discount: q.discount,
    shipping_fee: q.shipping_fee,
    total: q.total,
    weight_g: q.weight_g,
    items: q.items.map((x) => ({
      variant_id: x.variant_id,
      quantity: x.quantity,
      unit_price: x.unit_price,
    })),
  });
});
orderRouter.post("/", async (req, res) => {
  const input = checkout
    .extend({ request_key: z.uuid(), expected_total: z.number().int().min(0) })
    .parse(req.body);
  const id = await createOrder(req.user.id, input);
  res.status(201).json(await orderDetail(id, req.user));
});
orderRouter.get("/", async (req, res) => {
  const page = Math.max(1, Number(req.query.page) || 1);
  res.json(
    (
      await pool.query(
        "SELECT id,code,status,payment_method,payment_status,total,created_at,expires_at,shipped_at FROM orders WHERE user_id=$1 ORDER BY created_at DESC LIMIT 20 OFFSET $2",
        [req.user.id, (page - 1) * 20],
      )
    ).rows,
  );
});
orderRouter.get("/:id", async (req, res) =>
  res.json(await orderDetail(z.uuid().parse(req.params.id), req.user)),
);
orderRouter.post("/:id/cancel", async (req, res) => {
  const id = z.uuid().parse(req.params.id);
  await transaction(async (c) => {
    const o = await one(
      c,
      "SELECT * FROM orders WHERE id=$1 AND user_id=$2 FOR UPDATE",
      [id, req.user.id],
    );
    assert(o, "Không tìm thấy đơn hàng.", 404);
    assert(o.status === "PENDING", "Bạn chỉ được hủy đơn Chưa xử lý.", 409);
    await cancelLocked(c, o, req.user.id, "Khách hàng hủy đơn");
  });
  res.json(await orderDetail(id, req.user));
});
orderRouter.post("/:id/payment", async (req, res) => {
  const id = z.uuid().parse(req.params.id);
  const input = z
    .object({
      result: z.enum(["success", "failure", "pending"]),
      transaction_key: z.uuid(),
    })
    .parse(req.body);
  const result = await transaction(async (c) => {
    const o = await one(
      c,
      "SELECT * FROM orders WHERE id=$1 AND user_id=$2 FOR UPDATE",
      [id, req.user.id],
    );
    assert(o, "Không tìm thấy đơn hàng.", 404);
    assert(o.payment_method !== "COD", "COD được thanh toán khi giao hàng.");
    assert(
      o.status !== "CANCELLED" && o.status !== "DELIVERED",
      "Đơn hàng không thể thanh toán.",
      409,
    );
    if (o.payment_status === "PAID") return { ok: true };
    if (o.expires_at && new Date(o.expires_at) <= new Date()) {
      await cancelLocked(c, o, null, "Hết hạn chờ thanh toán");
      return { expired: true };
    }
    if (input.result === "pending") {
      await c.query("UPDATE orders SET payment_status='PENDING' WHERE id=$1", [
        id,
      ]);
      await event(
        c,
        id,
        req.user.id,
        "PAYMENT_PENDING",
        "Khách hàng báo đã chuyển khoản; chưa xác nhận thanh toán",
      );
      return { ok: true };
    }
    assert(
      o.payment_method === "GATEWAY",
      "Chuyển khoản cần Admin xác nhận; nút báo chuyển khoản không đồng nghĩa đã thanh toán.",
    );
    const prior = await one(
      c,
      "SELECT order_id FROM payments WHERE transaction_key=$1",
      [input.transaction_key],
    );
    if (prior) {
      assert(prior.order_id === id, "Mã giao dịch đã được sử dụng.", 409);
      return { ok: true };
    }
    const status = input.result === "success" ? "PAID" : "FAILED";
    await c.query(
      "INSERT INTO payments(order_id,transaction_key,amount,status,actor_id) VALUES($1,$2,$3,$4,$5)",
      [id, input.transaction_key, o.total, status, req.user.id],
    );
    await c.query(
      "UPDATE orders SET payment_status=$1,paid_at=CASE WHEN $1='PAID' THEN now() ELSE NULL END WHERE id=$2",
      [status, id],
    );
    await event(
      c,
      id,
      req.user.id,
      "PAYMENT_" + status,
      "Kết quả thanh toán mô phỏng",
    );
    return { ok: true };
  });
  assert(!result.expired, "Đơn đã hết hạn và được hủy.", 409);
  res.json(await orderDetail(id, req.user));
});
