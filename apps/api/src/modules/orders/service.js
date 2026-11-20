import crypto from "node:crypto";
import { pool, one, transaction } from "../../db.js";
import { assert } from "../../lib/errors.js";
import { unitPrice, discountFor, shippingFee } from "../../lib/pricing.js";
export async function event(c, id, actor, action, note = "") {
  await c.query(
    "INSERT INTO order_events(order_id,actor_id,action,note) VALUES($1,$2,$3,$4)",
    [id, actor, action, note],
  );
}
export async function quote(c, userId, input, lock = false) {
  if (lock) {
    const selected = (
      await c.query(
        "SELECT v.id,v.product_id FROM cart_items ci JOIN variants v ON v.id=ci.variant_id WHERE ci.user_id=$1",
        [userId],
      )
    ).rows;
    await c.query(
      "SELECT id FROM products WHERE id=ANY($1::uuid[]) ORDER BY id FOR UPDATE",
      [selected.map((v) => v.product_id)],
    );
    await c.query(
      "SELECT id FROM variants WHERE id=ANY($1::uuid[]) ORDER BY id FOR UPDATE",
      [selected.map((v) => v.id)],
    );
  }
  const items = (
    await c.query(
      `SELECT ci.quantity,v.id AS variant_id,v.sku,v.size,v.color,v.stock,v.reserved,v.weight_g,p.id AS product_id,p.name,p.images,p.active,p.cost,p.margin,p.discount_percent FROM cart_items ci JOIN variants v ON v.id=ci.variant_id JOIN products p ON p.id=v.product_id WHERE ci.user_id=$1 ORDER BY v.id`,
      [userId],
    )
  ).rows;
  assert(items.length, "Giỏ hàng đang trống.");
  let subtotal = 0,
    weight = 0;
  for (const item of items) {
    assert(item.active, "Sản phẩm đã ngừng bán.");
    assert(item.cost > 0, "Sản phẩm chưa có giá vốn hợp lệ.");
    assert(
      item.quantity <= item.stock - item.reserved,
      `${item.name} size ${item.size} không đủ hàng.`,
      409,
      "OUT_OF_STOCK",
    );
    item.unit_price = unitPrice(item);
    subtotal += item.unit_price * item.quantity;
    weight += item.weight_g * item.quantity;
  }
  let voucher = null;
  if (input.voucher_code) {
    voucher = await one(
      c,
      `SELECT * FROM vouchers WHERE code=$1 ${lock ? "FOR UPDATE" : ""}`,
      [input.voucher_code.toUpperCase().trim()],
    );
    assert(
      voucher?.active &&
        new Date(voucher.starts_at) <= new Date() &&
        new Date(voucher.ends_at) > new Date() &&
        voucher.used_count < voucher.max_uses,
      "Voucher không hợp lệ, hết hạn hoặc hết lượt.",
    );
  }
  const rate = await one(
    c,
    "SELECT * FROM shipping_rates WHERE $1=ANY(provinces) OR zone='OTHER' ORDER BY (zone='OTHER') ASC LIMIT 1",
    [input.recipient.province],
  );
  assert(rate, "Chưa có biểu phí vận chuyển cho địa chỉ này.");
  const discount = discountFor(subtotal, voucher);
  const shipping_fee = shippingFee(rate, weight, input.payment_method);
  const total = subtotal - discount + shipping_fee;
  assert(
    Number.isSafeInteger(total) && total <= 2000000000,
    "Tổng giá trị đơn hàng vượt giới hạn hỗ trợ.",
  );
  return {
    items,
    subtotal,
    discount,
    shipping_fee,
    total,
    weight_g: weight,
    voucher,
  };
}
export async function createOrder(userId, input) {
  return transaction(async (c) => {
    await c.query("SELECT id FROM users WHERE id=$1 FOR UPDATE", [userId]);
    const existing = await one(
      c,
      "SELECT id FROM orders WHERE user_id=$1 AND request_key=$2",
      [userId, input.request_key],
    );
    if (existing) return existing.id;
    const q = await quote(c, userId, input, true);
    assert(
      q.total === input.expected_total,
      "Giá, voucher hoặc phí vận chuyển đã thay đổi. Hãy kiểm tra lại đơn hàng.",
      409,
      "PRICE_CHANGED",
    );
    const code =
      "JS-" +
      new Date().toISOString().slice(2, 10).replaceAll("-", "") +
      "-" +
      crypto.randomBytes(3).toString("hex").toUpperCase();
    const order = await one(
      c,
      `INSERT INTO orders(code,user_id,payment_method,recipient,note,subtotal,discount,shipping_fee,total,voucher_id,voucher_code,request_key,expires_at) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,CASE WHEN $3='COD' THEN NULL ELSE now()+interval '15 minutes' END) RETURNING id`,
      [
        code,
        userId,
        input.payment_method,
        JSON.stringify(input.recipient),
        input.note,
        q.subtotal,
        q.discount,
        q.shipping_fee,
        q.total,
        q.voucher?.id,
        q.voucher?.code,
        input.request_key,
      ],
    );
    for (const item of q.items) {
      await c.query("UPDATE variants SET reserved=reserved+$1 WHERE id=$2", [
        item.quantity,
        item.variant_id,
      ]);
      await c.query(
        "INSERT INTO order_items(order_id,variant_id,product_name,sku,size,color,image,quantity,unit_price,unit_cost) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)",
        [
          order.id,
          item.variant_id,
          item.name,
          item.sku,
          item.size,
          item.color,
          item.images[0] || null,
          item.quantity,
          item.unit_price,
          item.cost,
        ],
      );
    }
    if (q.voucher)
      await c.query("UPDATE vouchers SET used_count=used_count+1 WHERE id=$1", [
        q.voucher.id,
      ]);
    await c.query("DELETE FROM cart_items WHERE user_id=$1", [userId]);
    await event(c, order.id, userId, "CREATED", "Đã giữ hàng");
    return order.id;
  });
}
export async function cancelLocked(c, order, actor, note) {
  assert(
    !order.shipped_at,
    "Đã xuất kho: cần xác nhận hàng thực tế trước khi xử lý trả hàng.",
  );
  assert(
    ["PENDING", "CONFIRMED"].includes(order.status),
    "Không thể hủy đơn ở trạng thái hiện tại.",
    409,
  );
  const items = (
    await c.query(
      "SELECT * FROM order_items WHERE order_id=$1 ORDER BY variant_id",
      [order.id],
    )
  ).rows;
  for (const item of items) {
    await c.query("SELECT id FROM variants WHERE id=$1 FOR UPDATE", [
      item.variant_id,
    ]);
    await c.query("UPDATE variants SET reserved=reserved-$1 WHERE id=$2", [
      item.quantity,
      item.variant_id,
    ]);
  }
  await c.query(
    "UPDATE orders SET status='CANCELLED',cancelled_at=now(),payment_status=CASE WHEN payment_status='PAID' THEN 'REFUND_PENDING' ELSE payment_status END WHERE id=$1",
    [order.id],
  );
  if (order.voucher_id)
    await c.query(
      "UPDATE vouchers SET used_count=GREATEST(0,used_count-1) WHERE id=$1",
      [order.voucher_id],
    );
  await event(c, order.id, actor, "CANCELLED", note);
}
export async function expireOrders() {
  let count = 0;
  while (count < 100) {
    const expired = await transaction(async (c) => {
      const order = await one(
        c,
        "SELECT * FROM orders WHERE status='PENDING' AND payment_method<>'COD' AND payment_status IN ('UNPAID','PENDING','FAILED') AND expires_at<=now() ORDER BY id LIMIT 1 FOR UPDATE SKIP LOCKED",
      );
      if (!order) return false;
      await cancelLocked(c, order, null, "Hết 15 phút chờ thanh toán");
      return true;
    });
    if (!expired) break;
    count++;
  }
  return count;
}
export async function orderDetail(id, user) {
  const order = await one(
    pool,
    `SELECT o.*,u.name AS customer_name,u.email AS customer_email FROM orders o JOIN users u ON u.id=o.user_id WHERE o.id=$1 AND ($2::boolean OR o.user_id=$3)`,
    [id, user.role === "ADMIN", user.id],
  );
  assert(order, "Không tìm thấy đơn hàng.", 404);
  order.items = (
    await pool.query(
      "SELECT * FROM order_items WHERE order_id=$1 ORDER BY product_name,size",
      [id],
    )
  ).rows;
  if (user.role !== "ADMIN")
    order.items = order.items.map(({ unit_cost, ...item }) => item);
  order.events = (
    await pool.query(
      "SELECT e.*,u.name AS actor_name FROM order_events e LEFT JOIN users u ON u.id=e.actor_id WHERE order_id=$1 ORDER BY e.created_at",
      [id],
    )
  ).rows;
  order.payments = (
    await pool.query(
      "SELECT id,status,amount,provider,created_at FROM payments WHERE order_id=$1 ORDER BY created_at",
      [id],
    )
  ).rows;
  return order;
}
