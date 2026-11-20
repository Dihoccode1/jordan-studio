import { Router } from "express";
import { z } from "zod";
import crypto from "node:crypto";
import { pool, one, transaction } from "../../db.js";
import { auth, admin, passwordReady } from "../../middleware/auth.js";
import { assert } from "../../lib/errors.js";
export const inventoryRouter = Router();
inventoryRouter.use(auth, admin, passwordReady);
inventoryRouter.get("/", async (req, res) => {
  const at = req.query.at ? z.iso.datetime().parse(req.query.at) : null;
  res.json(
    (
      await pool.query(
        `SELECT v.*,p.name,p.code,p.cost,p.images,COALESCE((SELECT sum(m.quantity) FROM inventory_movements m WHERE m.variant_id=v.id AND ($1::timestamptz IS NULL OR m.created_at<=$1)),0)::integer AS stock_at FROM variants v JOIN products p ON p.id=v.product_id ORDER BY p.name,v.color,v.size`,
        [at],
      )
    ).rows,
  );
});
inventoryRouter.get("/movements", async (req, res) =>
  res.json(
    (
      await pool.query(
        "SELECT m.*,v.sku,v.size,v.color,p.name,u.name AS actor_name FROM inventory_movements m JOIN variants v ON v.id=m.variant_id JOIN products p ON p.id=v.product_id LEFT JOIN users u ON u.id=m.actor_id WHERE ($1::uuid IS NULL OR m.variant_id=$1) ORDER BY m.created_at DESC LIMIT 500",
        [req.query.variant_id ? z.uuid().parse(req.query.variant_id) : null],
      )
    ).rows,
  ),
);
inventoryRouter.get("/receipts", async (req, res) =>
  res.json(
    (
      await pool.query(
        "SELECT r.*,COALESCE(jsonb_agg(jsonb_build_object('variant_id',ri.variant_id,'sku',v.sku,'name',p.name,'size',v.size,'color',v.color,'quantity',ri.quantity,'unit_cost',ri.unit_cost)) FILTER(WHERE ri.id IS NOT NULL),'[]') AS items FROM receipts r LEFT JOIN receipt_items ri ON ri.receipt_id=r.id LEFT JOIN variants v ON v.id=ri.variant_id LEFT JOIN products p ON p.id=v.product_id GROUP BY r.id ORDER BY r.created_at DESC LIMIT 200",
      )
    ).rows,
  ),
);
const receipt = z
  .object({
    note: z.string().max(500).default(""),
    items: z
      .array(
        z.object({
          variant_id: z.uuid(),
          quantity: z.number().int().min(1).max(100000),
          unit_cost: z.number().int().min(1).max(100000000),
        }),
      )
      .min(1)
      .max(100),
  })
  .refine(
    (x) => new Set(x.items.map((i) => i.variant_id)).size === x.items.length,
    "Một SKU chỉ xuất hiện một lần trong phiếu.",
  );
inventoryRouter.post("/receipts", async (req, res) => {
  const x = receipt.parse(req.body);
  const r = await transaction(async (c) => {
    const row = await one(
      c,
      "INSERT INTO receipts(code,note,created_by) VALUES($1,$2,$3) RETURNING *",
      [
        "PN-" + Date.now() + "-" + crypto.randomBytes(2).toString("hex"),
        x.note,
        req.user.id,
      ],
    );
    for (const item of x.items)
      await c.query(
        "INSERT INTO receipt_items(receipt_id,variant_id,quantity,unit_cost) VALUES($1,$2,$3,$4)",
        [row.id, item.variant_id, item.quantity, item.unit_cost],
      );
    return row;
  });
  res.status(201).json(r);
});
inventoryRouter.put("/receipts/:id", async (req, res) => {
  const x = receipt.parse(req.body);
  const id = z.uuid().parse(req.params.id);
  await transaction(async (c) => {
    const r = await one(c, "SELECT * FROM receipts WHERE id=$1 FOR UPDATE", [
      id,
    ]);
    assert(
      r?.status === "DRAFT",
      "Phiếu không tồn tại hoặc đã hoàn thành.",
      409,
    );
    await c.query("UPDATE receipts SET note=$1 WHERE id=$2", [x.note, id]);
    await c.query("DELETE FROM receipt_items WHERE receipt_id=$1", [id]);
    for (const item of x.items)
      await c.query(
        "INSERT INTO receipt_items(receipt_id,variant_id,quantity,unit_cost) VALUES($1,$2,$3,$4)",
        [id, item.variant_id, item.quantity, item.unit_cost],
      );
  });
  res.json({ ok: true });
});
inventoryRouter.post("/receipts/:id/complete", async (req, res) => {
  const id = z.uuid().parse(req.params.id);
  await transaction(async (c) => {
    const r = await one(c, "SELECT * FROM receipts WHERE id=$1 FOR UPDATE", [
      id,
    ]);
    assert(
      r?.status === "DRAFT",
      "Phiếu không tồn tại hoặc đã hoàn thành.",
      409,
    );
    const items = (
      await c.query(
        "SELECT ri.*,v.product_id FROM receipt_items ri JOIN variants v ON v.id=ri.variant_id WHERE receipt_id=$1 ORDER BY v.product_id,v.id",
        [id],
      )
    ).rows;
    assert(items.length, "Phiếu nhập trống.");
    const productIds = [...new Set(items.map((x) => x.product_id))];
    await c.query(
      "SELECT id FROM products WHERE id=ANY($1::uuid[]) ORDER BY id FOR UPDATE",
      [productIds],
    );
    await c.query(
      "SELECT id FROM variants WHERE product_id=ANY($1::uuid[]) ORDER BY id FOR UPDATE",
      [productIds],
    );
    for (const pid of productIds) {
      const p = await one(c, "SELECT * FROM products WHERE id=$1 FOR UPDATE", [
        pid,
      ]);
      const current = await one(
        c,
        "SELECT COALESCE(sum(stock),0) AS stock FROM variants WHERE product_id=$1",
        [pid],
      );
      const incoming = items.filter((x) => x.product_id === pid);
      const qty = incoming.reduce((s, x) => s + x.quantity, 0);
      const value = incoming.reduce((s, x) => s + x.quantity * x.unit_cost, 0);
      await c.query(
        "UPDATE products SET cost=round(($1::numeric*$2::numeric+$3::numeric)/$4::numeric,0) WHERE id=$5",
        [current.stock, p.cost, value, current.stock + qty, pid],
      );
    }
    for (const item of items) {
      await c.query("UPDATE variants SET stock=stock+$1 WHERE id=$2", [
        item.quantity,
        item.variant_id,
      ]);
      await c.query(
        "INSERT INTO inventory_movements(variant_id,kind,quantity,receipt_id,actor_id) VALUES($1,'RECEIPT',$2,$3,$4)",
        [item.variant_id, item.quantity, id, req.user.id],
      );
    }
    await c.query(
      "UPDATE receipts SET status='COMPLETED',completed_at=now() WHERE id=$1",
      [id],
    );
  });
  res.json({ ok: true });
});
