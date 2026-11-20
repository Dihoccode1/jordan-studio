import { Router } from "express";
import { z } from "zod";
import bcrypt from "bcryptjs";
import crypto from "node:crypto";
import multer from "multer";
import { pool, one, transaction } from "../../db.js";
import { auth, admin, passwordReady } from "../../middleware/auth.js";
import { assert } from "../../lib/errors.js";
import { productSelect } from "../catalog/routes.js";
import {
  orderDetail,
  cancelLocked,
  event,
  expireOrders,
} from "../orders/service.js";
export const adminRouter = Router();
adminRouter.use(auth, admin, passwordReady);
const id = (x) => z.uuid().parse(x);
const audit = (c, user, action, entity, details = {}) =>
  c.query(
    "INSERT INTO audit_logs(actor_id,action,entity_id,details) VALUES($1,$2,$3,$4)",
    [user, action, entity, JSON.stringify(details)],
  );
adminRouter.get("/users", async (req, res) =>
  res.json(
    (
      await pool.query(
        "SELECT id,email,name,phone,role,locked,must_change_password,created_at FROM users ORDER BY created_at DESC LIMIT 500",
      )
    ).rows,
  ),
);
adminRouter.post("/users", async (req, res) => {
  const x = z
    .object({
      email: z.email().transform((x) => x.toLowerCase()),
      name: z.string().min(2).max(100),
      phone: z.string().max(20).default(""),
      password: z.string().min(8).max(128),
    })
    .parse(req.body);
  const u = await one(
    pool,
    "INSERT INTO users(email,name,phone,password_hash,must_change_password) VALUES($1,$2,$3,$4,true) RETURNING id,email,name,role,locked",
    [x.email, x.name, x.phone, await bcrypt.hash(x.password, 12)],
  );
  res.status(201).json(u);
});
adminRouter.patch("/users/:id", async (req, res) => {
  const userId = id(req.params.id);
  const x = z.object({ locked: z.boolean() }).parse(req.body);
  assert(userId !== req.user.id, "Không được tự khóa tài khoản.");
  await transaction(async (c) => {
    const u = await one(c, "SELECT * FROM users WHERE id=$1 FOR UPDATE", [
      userId,
    ]);
    assert(u, "Không tìm thấy người dùng.", 404);
    assert(u.role === "USER", "Không được khóa tài khoản quản trị tại đây.");
    await c.query("UPDATE users SET locked=$1 WHERE id=$2", [x.locked, userId]);
    if (x.locked)
      await c.query("DELETE FROM sessions WHERE user_id=$1", [userId]);
    await audit(c, req.user.id, "USER_LOCK", userId, x);
  });
  res.json({ ok: true });
});
adminRouter.post("/users/:id/reset-password", async (req, res) => {
  const userId = id(req.params.id);
  const x = z.object({ password: z.string().min(8).max(128) }).parse(req.body);
  assert(userId !== req.user.id, "Hãy dùng chức năng đổi mật khẩu tài khoản.");
  await transaction(async (c) => {
    const u = await one(
      c,
      "SELECT id FROM users WHERE id=$1 AND role='USER' FOR UPDATE",
      [userId],
    );
    assert(u, "Không tìm thấy tài khoản khách hàng.", 404);
    await c.query(
      "UPDATE users SET password_hash=$1,must_change_password=true WHERE id=$2",
      [await bcrypt.hash(x.password, 12), userId],
    );
    await c.query("DELETE FROM sessions WHERE user_id=$1", [userId]);
    await audit(c, req.user.id, "PASSWORD_RESET", userId);
  });
  res.json({ ok: true });
});
adminRouter.post("/categories", async (req, res) => {
  const x = z
    .object({
      name: z.string().trim().min(2).max(100),
      slug: z
        .string()
        .regex(/^[a-z0-9-]+$/)
        .max(100),
    })
    .parse(req.body);
  res
    .status(201)
    .json(
      await one(
        pool,
        "INSERT INTO categories(name,slug) VALUES($1,$2) RETURNING *",
        [x.name, x.slug],
      ),
    );
});
adminRouter.patch("/categories/:id", async (req, res) => {
  const x = z
    .object({ name: z.string().trim().min(2).max(100) })
    .parse(req.body);
  const result = await one(
    pool,
    "UPDATE categories SET name=$1 WHERE id=$2 RETURNING *",
    [x.name, id(req.params.id)],
  );
  assert(result, "Không tìm thấy danh mục.", 404);
  res.json(result);
});
adminRouter.get("/products", async (req, res) =>
  res.json(
    (await pool.query(`${productSelect} ORDER BY p.created_at DESC`)).rows,
  ),
);
const image = z
  .string()
  .max(2000)
  .refine(
    (x) =>
      x.startsWith("/assets/") ||
      /^\/api\/media\/[0-9a-f-]+$/.test(x) ||
      /^https:\/\//.test(x),
    "Ảnh phải là URL HTTPS hoặc ảnh đã tải lên.",
  );
const productSchema = z.object({
  category_id: z.uuid(),
  code: z.string().trim().min(2).max(100),
  slug: z
    .string()
    .regex(/^[a-z0-9-]+$/)
    .max(150),
  name: z.string().trim().min(2).max(200),
  description: z.string().max(5000).default(""),
  images: z.array(image).max(10),
  margin: z.number().min(0).max(10).default(0.3),
  discount_percent: z.number().min(0).max(100).default(0),
  active: z.boolean().default(true),
  featured: z.boolean().default(false),
});
adminRouter.post("/products", async (req, res) => {
  const x = productSchema
    .extend({
      variants: z
        .array(
          z.object({
            sku: z.string().min(2).max(100),
            size: z.number().min(20).max(60),
            color: z.string().min(1).max(100),
            weight_g: z.number().int().min(1).max(30000).default(1200),
          }),
        )
        .min(1)
        .max(100),
    })
    .parse(req.body);
  const result = await transaction(async (c) => {
    const p = await one(
      c,
      "INSERT INTO products(category_id,code,slug,name,description,images,margin,discount_percent,active,featured) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING *",
      [
        x.category_id,
        x.code,
        x.slug,
        x.name,
        x.description,
        JSON.stringify(x.images),
        x.margin,
        x.discount_percent,
        x.active,
        x.featured,
      ],
    );
    for (const v of x.variants)
      await c.query(
        "INSERT INTO variants(product_id,sku,size,color,weight_g) VALUES($1,$2,$3,$4,$5)",
        [p.id, v.sku, v.size, v.color, v.weight_g],
      );
    await audit(c, req.user.id, "PRODUCT_CREATE", p.id);
    return p;
  });
  res.status(201).json(result);
});
adminRouter.patch("/products/:id", async (req, res) => {
  const x = productSchema.partial().parse(req.body);
  assert(Object.keys(x).length, "Chưa có dữ liệu cập nhật.");
  const cols = Object.keys(x);
  const values = cols.map((k) =>
    k === "images" ? JSON.stringify(x[k]) : x[k],
  );
  const p = await one(
    pool,
    `UPDATE products SET ${cols.map((k, i) => `${k}=$${i + 1}`).join(",")} WHERE id=$${cols.length + 1} RETURNING *`,
    [...values, id(req.params.id)],
  );
  assert(p, "Không tìm thấy sản phẩm.", 404);
  res.json(p);
});
adminRouter.delete("/products/:id", async (req, res) => {
  const productId = id(req.params.id);
  const result = await transaction(async (c) => {
    const p = await one(c, "SELECT id FROM products WHERE id=$1 FOR UPDATE", [
      productId,
    ]);
    assert(p, "Không tìm thấy sản phẩm.", 404);
    const history = await one(
      c,
      `SELECT EXISTS(SELECT 1 FROM variants v WHERE v.product_id=$1 AND (EXISTS(SELECT 1 FROM inventory_movements m WHERE m.variant_id=v.id) OR EXISTS(SELECT 1 FROM receipt_items r WHERE r.variant_id=v.id) OR EXISTS(SELECT 1 FROM order_items o WHERE o.variant_id=v.id) OR EXISTS(SELECT 1 FROM cart_items ci WHERE ci.variant_id=v.id))) AS used`,
      [productId],
    );
    if (history.used) {
      await c.query("UPDATE products SET active=false WHERE id=$1", [
        productId,
      ]);
      return { hidden: true };
    }
    await c.query("DELETE FROM products WHERE id=$1", [productId]);
    return { deleted: true };
  });
  res.json(result);
});
adminRouter.post("/products/:id/variants", async (req, res) => {
  const x = z
    .object({
      sku: z.string().min(2).max(100),
      size: z.number().min(20).max(60),
      color: z.string().min(1).max(100),
      weight_g: z.number().int().min(1).max(30000).default(1200),
    })
    .parse(req.body);
  res
    .status(201)
    .json(
      await one(
        pool,
        "INSERT INTO variants(product_id,sku,size,color,weight_g) VALUES($1,$2,$3,$4,$5) RETURNING *",
        [id(req.params.id), x.sku, x.size, x.color, x.weight_g],
      ),
    );
});
adminRouter.patch("/variants/:id", async (req, res) => {
  const x = z
    .object({
      low_stock: z.number().int().min(0).max(99999),
      weight_g: z.number().int().min(1).max(30000),
    })
    .parse(req.body);
  res.json(
    await one(
      pool,
      "UPDATE variants SET low_stock=$1,weight_g=$2 WHERE id=$3 RETURNING *",
      [x.low_stock, x.weight_g, id(req.params.id)],
    ),
  );
});
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 2 * 1024 * 1024, files: 1 },
});
adminRouter.post("/media", upload.single("file"), async (req, res) => {
  const f = req.file;
  assert(f, "Chưa chọn hình ảnh.");
  const b = f.buffer;
  const valid =
    (f.mimetype === "image/png" &&
      b
        .subarray(0, 8)
        .equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) ||
    (f.mimetype === "image/jpeg" &&
      b[0] === 255 &&
      b[1] === 216 &&
      b[2] === 255) ||
    (f.mimetype === "image/webp" &&
      b.toString("ascii", 0, 4) === "RIFF" &&
      b.toString("ascii", 8, 12) === "WEBP");
  assert(valid, "Chỉ chấp nhận ảnh PNG, JPEG, WebP hợp lệ.");
  const media = await one(
    pool,
    "INSERT INTO media(content_type,data) VALUES($1,$2) RETURNING id",
    [f.mimetype, b],
  );
  res.status(201).json({ url: "/api/media/" + media.id });
});
adminRouter.get("/orders", async (req, res) => {
  await expireOrders();
  const x = z
    .object({
      status: z
        .enum(["", "PENDING", "CONFIRMED", "DELIVERED", "CANCELLED"])
        .default(""),
      from: z.iso.date().optional(),
      to: z.iso.date().optional(),
      q: z.string().max(100).default(""),
      sort: z.enum(["newest", "ward"]).default("newest"),
    })
    .parse(req.query);
  if (x.from && x.to) assert(x.from <= x.to, "Khoảng thời gian không hợp lệ.");
  res.json(
    (
      await pool.query(
        `SELECT o.*,u.name AS customer_name FROM orders o JOIN users u ON u.id=o.user_id WHERE ($1='' OR o.status=$1) AND ($2::date IS NULL OR o.created_at >= $2::date AT TIME ZONE 'Asia/Ho_Chi_Minh') AND ($3::date IS NULL OR o.created_at < ($3::date+1) AT TIME ZONE 'Asia/Ho_Chi_Minh') AND (o.code ILIKE $4 OR u.name ILIKE $4) ORDER BY ${x.sort === "ward" ? "o.recipient->>'ward',o.created_at DESC" : "o.created_at DESC"} LIMIT 500`,
        [x.status, x.from || null, x.to || null, `%${x.q}%`],
      )
    ).rows,
  );
});
adminRouter.get("/orders/:id", async (req, res) =>
  res.json(await orderDetail(id(req.params.id), req.user)),
);
adminRouter.post("/orders/:id/actions", async (req, res) => {
  const orderId = id(req.params.id);
  const { action, note } = z
    .object({
      action: z.enum([
        "confirm",
        "ship",
        "deliver",
        "cancel",
        "confirm_payment",
        "refund",
        "return",
      ]),
      note: z.string().max(500).default(""),
    })
    .parse(req.body);
  await transaction(async (c) => {
    const o = await one(c, "SELECT * FROM orders WHERE id=$1 FOR UPDATE", [
      orderId,
    ]);
    assert(o, "Không tìm thấy đơn hàng.", 404);
    if (action === "confirm") {
      assert(o.status === "PENDING", "Chỉ xác nhận đơn Chưa xử lý.", 409);
      assert(
        o.payment_method === "COD" || o.payment_status === "PAID",
        "Đơn thanh toán trước phải được thanh toán.",
      );
      await c.query("UPDATE orders SET status='CONFIRMED' WHERE id=$1", [
        orderId,
      ]);
    }
    if (action === "ship") {
      assert(
        o.status === "CONFIRMED" && !o.shipped_at,
        "Đơn chưa xác nhận hoặc đã xuất kho.",
        409,
      );
      const items = (
        await c.query(
          "SELECT * FROM order_items WHERE order_id=$1 ORDER BY variant_id",
          [orderId],
        )
      ).rows;
      for (const item of items) {
        const v = await one(
          c,
          "SELECT * FROM variants WHERE id=$1 FOR UPDATE",
          [item.variant_id],
        );
        assert(
          v.stock >= item.quantity && v.reserved >= item.quantity,
          "Không đủ số lượng để xuất kho.",
          409,
        );
        await c.query(
          "UPDATE variants SET stock=stock-$1,reserved=reserved-$1 WHERE id=$2",
          [item.quantity, item.variant_id],
        );
        await c.query(
          "INSERT INTO inventory_movements(variant_id,kind,quantity,order_id,actor_id) VALUES($1,'SALE',$2,$3,$4)",
          [item.variant_id, -item.quantity, orderId, req.user.id],
        );
      }
      await c.query("UPDATE orders SET shipped_at=now() WHERE id=$1", [
        orderId,
      ]);
    }
    if (action === "deliver") {
      assert(
        o.status === "CONFIRMED" && o.shipped_at,
        "Đơn phải được xuất kho trước khi giao thành công.",
        409,
      );
      await c.query(
        "UPDATE orders SET status='DELIVERED',delivered_at=now(),payment_status=CASE WHEN payment_method='COD' THEN 'PAID' ELSE payment_status END,paid_at=CASE WHEN payment_method='COD' THEN now() ELSE paid_at END WHERE id=$1",
        [orderId],
      );
      if (o.payment_method === "COD")
        await c.query(
          "INSERT INTO payments(order_id,transaction_key,amount,status,provider,actor_id) VALUES($1,$2,$3,'PAID','COD_SIMULATOR',$4)",
          [orderId, "cod:" + orderId, o.total, req.user.id],
        );
    }
    if (action === "cancel")
      await cancelLocked(c, o, req.user.id, note || "Admin hủy đơn");
    if (action === "confirm_payment") {
      assert(
        o.payment_method === "BANK" &&
          ["PENDING", "CONFIRMED"].includes(o.status) &&
          ["UNPAID", "PENDING", "FAILED"].includes(o.payment_status),
        "Đơn không thể xác nhận chuyển khoản.",
        409,
      );
      if (o.expires_at)
        assert(new Date(o.expires_at) > new Date(), "Đơn đã hết hạn.");
      await c.query(
        "UPDATE orders SET payment_status='PAID',paid_at=now() WHERE id=$1",
        [orderId],
      );
      await c.query(
        "INSERT INTO payments(order_id,transaction_key,amount,status,provider,actor_id) VALUES($1,$2,$3,'PAID','BANK_SIMULATOR',$4)",
        [orderId, "bank:" + orderId, o.total, req.user.id],
      );
    }
    if (action === "refund") {
      assert(
        o.status === "CANCELLED" && o.payment_status === "REFUND_PENDING",
        "Không có khoản chờ hoàn tiền.",
        409,
      );
      await c.query("UPDATE orders SET payment_status='REFUNDED' WHERE id=$1", [
        orderId,
      ]);
      await c.query(
        "INSERT INTO payments(order_id,transaction_key,amount,status,actor_id) VALUES($1,$2,$3,'REFUNDED',$4)",
        [orderId, "refund:" + orderId, o.total, req.user.id],
      );
    }
    if (action === "return") {
      assert(
        o.status === "CONFIRMED" && o.shipped_at,
        "Chỉ nhận lại hàng đã xuất và chưa giao thành công.",
        409,
      );
      assert(
        note.trim().length >= 5,
        "Cần ghi rõ xác nhận hàng thực tế đã quay về kho.",
      );
      const items = (
        await c.query(
          "SELECT * FROM order_items WHERE order_id=$1 ORDER BY variant_id",
          [orderId],
        )
      ).rows;
      for (const item of items) {
        await c.query("SELECT id FROM variants WHERE id=$1 FOR UPDATE", [
          item.variant_id,
        ]);
        await c.query("UPDATE variants SET stock=stock+$1 WHERE id=$2", [
          item.quantity,
          item.variant_id,
        ]);
        await c.query(
          "INSERT INTO inventory_movements(variant_id,kind,quantity,order_id,actor_id,note) VALUES($1,'RETURN',$2,$3,$4,$5)",
          [item.variant_id, item.quantity, orderId, req.user.id, note],
        );
      }
      await c.query(
        "UPDATE orders SET status='CANCELLED',cancelled_at=now(),payment_status=CASE WHEN payment_status='PAID' THEN 'REFUND_PENDING' ELSE payment_status END WHERE id=$1",
        [orderId],
      );
      if (o.voucher_id)
        await c.query(
          "UPDATE vouchers SET used_count=GREATEST(0,used_count-1) WHERE id=$1",
          [o.voucher_id],
        );
    }
    if (action !== "cancel")
      await event(c, orderId, req.user.id, action.toUpperCase(), note);
    await audit(c, req.user.id, "ORDER_" + action.toUpperCase(), orderId, {
      note,
    });
  });
  res.json(await orderDetail(orderId, req.user));
});
adminRouter.get("/vouchers", async (req, res) =>
  res.json(
    (await pool.query("SELECT * FROM vouchers ORDER BY ends_at DESC")).rows,
  ),
);
const voucherSchema = z
  .object({
    code: z
      .string()
      .trim()
      .regex(/^[A-Za-z0-9_-]{3,40}$/)
      .transform((x) => x.toUpperCase()),
    kind: z.enum(["PERCENT", "FIXED"]),
    value: z.number().int().min(1).max(2000000000),
    min_order: z.number().int().min(0).max(2000000000),
    max_discount: z.number().int().min(1).max(2000000000).nullable(),
    max_uses: z.number().int().min(1).max(1000000),
    starts_at: z.iso.datetime(),
    ends_at: z.iso.datetime(),
    active: z.boolean(),
  })
  .refine(
    (x) => new Date(x.ends_at) > new Date(x.starts_at),
    "Ngày kết thúc phải sau ngày bắt đầu.",
  )
  .refine(
    (x) => x.kind !== "PERCENT" || x.value <= 100,
    "Phần trăm giảm tối đa 100.",
  );
adminRouter.post("/vouchers", async (req, res) => {
  const x = voucherSchema.parse(req.body);
  res
    .status(201)
    .json(
      await one(
        pool,
        "INSERT INTO vouchers(code,kind,value,min_order,max_discount,max_uses,starts_at,ends_at,active) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING *",
        Object.values(x),
      ),
    );
});
adminRouter.patch("/vouchers/:id", async (req, res) => {
  const x = voucherSchema.parse(req.body);
  res.json(
    await one(
      pool,
      "UPDATE vouchers SET code=$1,kind=$2,value=$3,min_order=$4,max_discount=$5,max_uses=$6,starts_at=$7,ends_at=$8,active=$9 WHERE id=$10 RETURNING *",
      [
        x.code,
        x.kind,
        x.value,
        x.min_order,
        x.max_discount,
        x.max_uses,
        x.starts_at,
        x.ends_at,
        x.active,
        id(req.params.id),
      ],
    ),
  );
});
adminRouter.get("/shipping-rates", async (req, res) =>
  res.json(
    (await pool.query("SELECT * FROM shipping_rates ORDER BY base_fee")).rows,
  ),
);
const shippingSchema = z.object({
  zone: z.string().regex(/^[A-Z0-9_-]{2,40}$/),
  name: z.string().min(2).max(100),
  provinces: z.array(z.string().min(2).max(100)).max(100),
  base_weight_g: z.number().int().min(1).max(100000),
  base_fee: z.number().int().min(0).max(10000000),
  extra_kg_fee: z.number().int().min(0).max(10000000),
  cod_fee: z.number().int().min(0).max(10000000),
});
adminRouter.post("/shipping-rates", async (req, res) => {
  const x = shippingSchema.parse(req.body);
  res
    .status(201)
    .json(
      await one(
        pool,
        "INSERT INTO shipping_rates(zone,name,provinces,base_weight_g,base_fee,extra_kg_fee,cod_fee) VALUES($1,$2,$3,$4,$5,$6,$7) RETURNING *",
        Object.values(x),
      ),
    );
});
adminRouter.patch("/shipping-rates/:id", async (req, res) => {
  const x = shippingSchema.parse(req.body);
  res.json(
    await one(
      pool,
      "UPDATE shipping_rates SET zone=$1,name=$2,provinces=$3,base_weight_g=$4,base_fee=$5,extra_kg_fee=$6,cod_fee=$7 WHERE id=$8 RETURNING *",
      [
        x.zone,
        x.name,
        x.provinces,
        x.base_weight_g,
        x.base_fee,
        x.extra_kg_fee,
        x.cod_fee,
        id(req.params.id),
      ],
    ),
  );
});
adminRouter.get("/audit", async (req, res) =>
  res.json(
    (
      await pool.query(
        "SELECT a.*,u.name AS actor_name FROM audit_logs a LEFT JOIN users u ON u.id=a.actor_id ORDER BY a.created_at DESC LIMIT 200",
      )
    ).rows,
  ),
);
