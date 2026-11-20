import bcrypt from "bcryptjs";
import { pool, transaction, one } from "../src/db.js";
export async function seed() {
  if (!process.env.SEED_ADMIN_PASSWORD || !process.env.SEED_CUSTOMER_PASSWORD)
    throw new Error(
      "Set SEED_ADMIN_PASSWORD and SEED_CUSTOMER_PASSWORD in the private environment.",
    );
  await transaction(async (c) => {
    const admin = await one(
      c,
      "INSERT INTO users(email,name,phone,password_hash,role) VALUES($1,'Studio Admin','0900000000',$2,'ADMIN') ON CONFLICT(email) DO NOTHING RETURNING id",
      [
        process.env.SEED_ADMIN_EMAIL || "admin@jordan.local",
        await bcrypt.hash(process.env.SEED_ADMIN_PASSWORD, 12),
      ],
    );
    await c.query(
      "INSERT INTO users(email,name,phone,password_hash) VALUES('user@jordan.local','Khách hàng Demo','0912345678',$1) ON CONFLICT(email) DO NOTHING",
      [await bcrypt.hash(process.env.SEED_CUSTOMER_PASSWORD, 12)],
    );
    const categories = {};
    for (const [slug, name] of [
      ["air-jordan-1", "Air Jordan 1"],
      ["air-jordan-4", "Air Jordan 4"],
      ["jordan-low", "Jordan Low"],
    ])
      categories[slug] = (
        await one(
          c,
          "INSERT INTO categories(name,slug) VALUES($1,$2) ON CONFLICT(slug) DO UPDATE SET slug=EXCLUDED.slug RETURNING id",
          [name, slug],
        )
      ).id;
    const products = [
      [
        "AJ1-CHI",
        "air-jordan-1-chicago",
        "Air Jordan 1 Retro High OG",
        "Chicago · Đỏ / Trắng / Đen",
        "air-jordan-1",
        "chicago.png",
        3500000,
        0.4,
        0,
      ],
      [
        "AJ4-MB",
        "air-jordan-4-military-blue",
        "Air Jordan 4 Retro",
        "Military Blue · Trắng / Xanh",
        "air-jordan-4",
        "military-blue.jpg",
        3200000,
        0.375,
        0,
      ],
      [
        "AJ1-PND",
        "air-jordan-1-low-panda",
        "Air Jordan 1 Low",
        "Panda · Trắng / Đen",
        "jordan-low",
        "panda.jpeg",
        2000000,
        0.4,
        10,
      ],
      [
        "AJ1-LF",
        "air-jordan-1-lost-and-found",
        "Air Jordan 1 High OG",
        "Lost & Found · Đỏ / Trắng",
        "air-jordan-1",
        "chicago-pair.jpg",
        4000000,
        0.35,
        0,
      ],
    ];
    for (const [
      code,
      slug,
      name,
      color,
      cat,
      img,
      cost,
      margin,
      discount,
    ] of products) {
      const existing = await one(c, "SELECT id FROM products WHERE code=$1", [
        code,
      ]);
      if (existing) continue;
      const p = await one(
        c,
        "INSERT INTO products(category_id,code,slug,name,description,images,cost,margin,discount_percent,featured) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,true) RETURNING id",
        [
          categories[cat],
          code,
          slug,
          name,
          `${name} ${color}. Phom dáng thể thao đặc trưng, thân giày kết hợp các lớp chất liệu và đế cao su. Chọn size EU phù hợp với bạn. Giá và tồn kho trong cửa hàng này là dữ liệu mô phỏng phục vụ đồ án.`,
          JSON.stringify(["/assets/" + img]),
          cost,
          margin,
          discount,
        ],
      );
      for (const size of [38, 39, 40, 40.5, 41, 42, 42.5, 43, 44]) {
        const stock = size === 38 ? 2 : size === 44 ? 0 : 8;
        const v = await one(
          c,
          "INSERT INTO variants(product_id,sku,size,color,stock) VALUES($1,$2,$3,$4,$5) RETURNING id",
          [p.id, code + "-" + size, size, color, stock],
        );
        if (stock)
          await c.query(
            "INSERT INTO inventory_movements(variant_id,kind,quantity,actor_id,note) VALUES($1,'OPENING',$2,$3,'Tồn đầu kỳ dữ liệu demo')",
            [v.id, stock, admin?.id || null],
          );
      }
    }
    for (const rate of [
      [
        "HCM",
        "TP. Hồ Chí Minh",
        ["TP. Hồ Chí Minh", "Hồ Chí Minh"],
        2000,
        25000,
        5000,
        0,
      ],
      ["HN", "Hà Nội", ["Hà Nội"], 2000, 35000, 7000, 0],
      ["OTHER", "Các tỉnh thành khác", [], 2000, 40000, 8000, 0],
    ])
      await c.query(
        "INSERT INTO shipping_rates(zone,name,provinces,base_weight_g,base_fee,extra_kg_fee,cod_fee) VALUES($1,$2,$3,$4,$5,$6,$7) ON CONFLICT(zone) DO NOTHING",
        rate,
      );
    await c.query(
      "INSERT INTO vouchers(code,kind,value,min_order,max_discount,max_uses,starts_at,ends_at) VALUES('WELCOME10','PERCENT',10,1000000,500000,100,now()-interval '1 day',now()+interval '1 year') ON CONFLICT(code) DO NOTHING",
    );
  });
  console.log(
    "Seed complete. Demo accounts are configured via private environment variables.",
  );
}
if (process.argv[1] === import.meta.filename) {
  try {
    await seed();
  } finally {
    await pool.end();
  }
}
