import { Router } from "express";
import { z } from "zod";
import { pool, one, transaction } from "../../db.js";
import { auth, passwordReady } from "../../middleware/auth.js";
import { assert } from "../../lib/errors.js";
import { priceSQL } from "../../lib/pricing.js";
export const catalogRouter = Router();
export const cartRouter = Router();
const variantSelect = `COALESCE((SELECT jsonb_agg(jsonb_build_object('id',v.id,'sku',v.sku,'size',v.size,'color',v.color,'stock',v.stock,'reserved',v.reserved,'available',v.stock-v.reserved,'weight_g',v.weight_g) ORDER BY v.color,v.size) FROM variants v WHERE v.product_id=p.id),'[]') AS variants`;
export const productSelect = `SELECT p.*,c.name AS category_name,c.slug AS category_slug,${priceSQL} AS price,round(p.cost*(1+p.margin))::integer AS original_price,${variantSelect} FROM products p JOIN categories c ON c.id=p.category_id`;
catalogRouter.get("/categories", async (req, res) =>
  res.json((await pool.query("SELECT * FROM categories ORDER BY name")).rows),
);
catalogRouter.get("/shipping-rates", async (req, res) =>
  res.json(
    (await pool.query("SELECT * FROM shipping_rates ORDER BY base_fee")).rows,
  ),
);
catalogRouter.get("/products", async (req, res) => {
  const input = z
    .object({
      q: z.string().max(100).default(""),
      category: z.string().max(100).default(""),
      min: z.coerce.number().min(0).default(0),
      max: z.coerce.number().min(0).default(2000000000),
      page: z.coerce.number().int().min(1).default(1),
      limit: z.coerce.number().int().min(1).max(48).default(12),
      sort: z
        .enum(["newest", "price_asc", "price_desc", "name"])
        .default("newest"),
      featured: z.enum(["true", "false"]).optional(),
    })
    .parse(req.query);
  assert(input.min <= input.max, "Khoảng giá không hợp lệ.");
  const where = `p.active=true AND (p.name ILIKE $1 OR p.code ILIKE $1) AND ($2='' OR c.slug=$2) AND ${priceSQL} BETWEEN $3 AND $4 AND ($5=false OR p.featured=true)`;
  const params = [
    `%${input.q}%`,
    input.category,
    input.min,
    input.max,
    input.featured === "true",
  ];
  const sorts = {
    newest: "p.created_at DESC,p.id",
    price_asc: "price ASC,p.id",
    price_desc: "price DESC,p.id",
    name: "p.name,p.id",
  };
  const total = (
    await one(
      pool,
      `SELECT count(*) AS n FROM products p JOIN categories c ON c.id=p.category_id WHERE ${where}`,
      params,
    )
  ).n;
  const items = (
    await pool.query(
      `${productSelect} WHERE ${where} ORDER BY ${sorts[input.sort]} LIMIT $6 OFFSET $7`,
      [...params, input.limit, (input.page - 1) * input.limit],
    )
  ).rows;
  res.json({
    items: items.map(({ cost, margin, ...p }) => p),
    total,
    page: input.page,
    pages: Math.ceil(total / input.limit),
  });
});
catalogRouter.get("/products/:slug", async (req, res) => {
  const p = await one(
    pool,
    `${productSelect} WHERE p.slug=$1 AND p.active=true`,
    [req.params.slug],
  );
  assert(p, "Không tìm thấy sản phẩm.", 404);
  delete p.cost;
  delete p.margin;
  res.json(p);
});
// Cost and margin are internal; strip these from public list responses too.
cartRouter.use(auth, passwordReady);
export async function getCart(db, userId) {
  return (
    await db.query(
      `SELECT ci.quantity,v.id AS variant_id,v.size,v.color,v.stock-v.reserved AS available,v.weight_g,p.id AS product_id,p.name,p.slug,p.images,p.active,${priceSQL} AS unit_price FROM cart_items ci JOIN variants v ON v.id=ci.variant_id JOIN products p ON p.id=v.product_id WHERE ci.user_id=$1 ORDER BY p.name,v.size`,
      [userId],
    )
  ).rows;
}
cartRouter.get("/", async (req, res) =>
  res.json(await getCart(pool, req.user.id)),
);
cartRouter.put("/:variantId", async (req, res) => {
  const id = z.uuid().parse(req.params.variantId);
  const { quantity } = z
    .object({ quantity: z.number().int().min(1).max(99) })
    .parse(req.body);
  await transaction(async (c) => {
    await c.query("SELECT id FROM users WHERE id=$1 FOR UPDATE", [req.user.id]);
    const v = await one(
      c,
      "SELECT v.stock-v.reserved AS available,p.active FROM variants v JOIN products p ON p.id=v.product_id WHERE v.id=$1",
      [id],
    );
    assert(v?.active, "Sản phẩm không còn kinh doanh.");
    assert(quantity <= v.available, "Số lượng vượt quá tồn kho khả dụng.");
    await c.query(
      "INSERT INTO cart_items(user_id,variant_id,quantity) VALUES($1,$2,$3) ON CONFLICT(user_id,variant_id) DO UPDATE SET quantity=EXCLUDED.quantity",
      [req.user.id, id, quantity],
    );
  });
  res.json(await getCart(pool, req.user.id));
});
cartRouter.delete("/:variantId", async (req, res) => {
  const id = z.uuid().parse(req.params.variantId);
  await transaction(async (c) => {
    await c.query("SELECT id FROM users WHERE id=$1 FOR UPDATE", [req.user.id]);
    await c.query("DELETE FROM cart_items WHERE user_id=$1 AND variant_id=$2", [
      req.user.id,
      id,
    ]);
  });
  res.json(await getCart(pool, req.user.id));
});
