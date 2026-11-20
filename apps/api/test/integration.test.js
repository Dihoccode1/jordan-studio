import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import dotenv from "dotenv";
dotenv.config({ path: new URL("../.env.local", import.meta.url), quiet: true });
const testUrl = process.env.TEST_DATABASE_URL;
if (!testUrl)
  throw new Error(
    "TEST_DATABASE_URL is required; use a dedicated database ending in _test.",
  );
assert.match(
  new URL(testUrl).pathname,
  /_test$/,
  "Refusing to modify a database without _test suffix",
);
process.env.DATABASE_URL = testUrl;
process.env.NODE_ENV = "test";
const { pool, one } = await import("../src/db.js");
const { app } = await import("../src/app.js");
const { migrate } = await import("../scripts/migrate.js");
const { seed } = await import("../scripts/seed.js");
const { expireOrders } = await import("../src/modules/orders/service.js");
let server, base, adminCookie;
async function request(path, method = "GET", body, cookie) {
  const r = await fetch(base + path, {
    method,
    headers: {
      "Content-Type": "application/json",
      ...(cookie ? { Cookie: cookie } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return {
    status: r.status,
    body: await r.json(),
    cookie: r.headers.get("set-cookie")?.split(";")[0],
  };
}
const recipient = {
  name: "Khách kiểm thử",
  phone: "0912345678",
  province: "Hà Nội",
  ward: "Phường Demo",
  address: "123 Đường Kiểm Thử",
};
async function customer() {
  const r = await request("/auth/register", "POST", {
    name: "Test User",
    phone: "0912345678",
    email: crypto.randomUUID() + "@test.local",
    password: "Testing123!",
  });
  assert.equal(r.status, 201);
  return { id: r.body.id, cookie: r.cookie };
}
async function fixture(stock = 5, cost = 1000000) {
  const category = await one(pool, "SELECT id FROM categories LIMIT 1");
  const key = crypto.randomBytes(6).toString("hex");
  const p = await one(
    pool,
    "INSERT INTO products(category_id,code,slug,name,images,cost,margin) VALUES($1,$2,$2,$2,$3,$4,.3) RETURNING *",
    [category.id, key, JSON.stringify(["/assets/chicago.png"]), cost],
  );
  const v = await one(
    pool,
    "INSERT INTO variants(product_id,sku,size,color,stock) VALUES($1,$2,42,'Đỏ',$3) RETURNING *",
    [p.id, key, stock],
  );
  if (stock)
    await pool.query(
      "INSERT INTO inventory_movements(variant_id,kind,quantity) VALUES($1,'OPENING',$2)",
      [v.id, stock],
    );
  return { p, v };
}
async function checkout(user, v, method = "COD", voucher = "") {
  let r = await request("/cart/" + v.id, "PUT", { quantity: 1 }, user.cookie);
  assert.equal(r.status, 200);
  const input = {
    recipient,
    payment_method: method,
    voucher_code: voucher,
    note: "",
  };
  r = await request("/orders/quote", "POST", input, user.cookie);
  assert.equal(r.status, 200, JSON.stringify(r.body));
  return {
    ...input,
    request_key: crypto.randomUUID(),
    expected_total: r.body.total,
  };
}
async function action(id, action, note = "") {
  const r = await request(
    "/admin/orders/" + id + "/actions",
    "POST",
    { action, note },
    adminCookie,
  );
  assert.equal(r.status, 200, JSON.stringify(r.body));
  return r.body;
}
before(async () => {
  await pool.query("DROP SCHEMA public CASCADE; CREATE SCHEMA public");
  await migrate();
  await seed();
  server = app.listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  base = "http://127.0.0.1:" + server.address().port + "/api";
  const r = await request("/auth/login", "POST", {
    email: process.env.SEED_ADMIN_EMAIL,
    password: process.env.SEED_ADMIN_PASSWORD,
  });
  assert.equal(r.status, 200);
  adminCookie = r.cookie;
});
after(async () => {
  await new Promise((resolve) => server.close(resolve));
  await pool.end();
});
test("phân quyền: khách không truy cập Admin và không xem đơn người khác", async () => {
  const a = await customer(),
    b = await customer(),
    { v } = await fixture();
  assert.equal(
    (await request("/admin/users", "GET", undefined, a.cookie)).status,
    403,
  );
  const o = await request("/orders", "POST", await checkout(a, v), a.cookie);
  assert.equal(o.status, 201);
  assert.equal(
    (await request("/orders/" + o.body.id, "GET", undefined, b.cookie)).status,
    404,
  );
});
test("hai khách cùng mua đôi cuối: chỉ một đơn thành công, không vượt tồn", async () => {
  const a = await customer(),
    b = await customer(),
    { v } = await fixture(1);
  const ia = await checkout(a, v),
    ib = await checkout(b, v);
  const results = await Promise.all([
    request("/orders", "POST", ia, a.cookie),
    request("/orders", "POST", ib, b.cookie),
  ]);
  assert.deepEqual(results.map((r) => r.status).sort(), [201, 409]);
  const actual = await one(
    pool,
    "SELECT stock,reserved FROM variants WHERE id=$1",
    [v.id],
  );
  assert.deepEqual(actual, { stock: 1, reserved: 1 });
});
test("tạo đơn idempotent, giá cũ được lưu; hủy giải phóng hàng đúng một lần", async () => {
  const user = await customer(),
    { p, v } = await fixture();
  const input = await checkout(user, v);
  const first = await request("/orders", "POST", input, user.cookie),
    again = await request("/orders", "POST", input, user.cookie);
  assert.equal(first.status, 201);
  assert.equal(first.body.id, again.body.id);
  await pool.query("UPDATE products SET margin=1 WHERE id=$1", [p.id]);
  const detail = await request(
    "/orders/" + first.body.id,
    "GET",
    undefined,
    user.cookie,
  );
  assert.equal(detail.body.items[0].unit_price, 1300000);
  assert.equal(
    (
      await request(
        "/orders/" + first.body.id + "/cancel",
        "POST",
        {},
        user.cookie,
      )
    ).status,
    200,
  );
  assert.equal(
    (
      await request(
        "/orders/" + first.body.id + "/cancel",
        "POST",
        {},
        user.cookie,
      )
    ).status,
    409,
  );
  assert.equal(
    (await one(pool, "SELECT reserved FROM variants WHERE id=$1", [v.id]))
      .reserved,
    0,
  );
});
test("đổi tổng tiền phía client bị từ chối, giỏ hàng và kho không đổi", async () => {
  const user = await customer(),
    { v } = await fixture();
  const input = await checkout(user, v);
  input.expected_total = 1;
  const r = await request("/orders", "POST", input, user.cookie);
  assert.equal(r.status, 409);
  assert.equal(r.body.error.code, "PRICE_CHANGED");
  assert.equal(
    (await one(pool, "SELECT reserved FROM variants WHERE id=$1", [v.id]))
      .reserved,
    0,
  );
});
test("thanh toán thất bại không thành công giả; hết 15 phút giải phóng hàng và voucher", async () => {
  const user = await customer(),
    { v } = await fixture();
  const o = await request(
    "/orders",
    "POST",
    await checkout(user, v, "GATEWAY", "WELCOME10"),
    user.cookie,
  );
  assert.equal(o.status, 201);
  let r = await request(
    "/orders/" + o.body.id + "/payment",
    "POST",
    { result: "failure", transaction_key: crypto.randomUUID() },
    user.cookie,
  );
  assert.equal(r.body.payment_status, "FAILED");
  await pool.query(
    "UPDATE orders SET expires_at=now()-interval '1 second' WHERE id=$1",
    [o.body.id],
  );
  await expireOrders();
  const detail = await request(
    "/orders/" + o.body.id,
    "GET",
    undefined,
    user.cookie,
  );
  assert.equal(detail.body.status, "CANCELLED");
  assert.equal(
    (await one(pool, "SELECT reserved FROM variants WHERE id=$1", [v.id]))
      .reserved,
    0,
  );
  r = await request(
    "/orders/" + o.body.id + "/payment",
    "POST",
    { result: "success", transaction_key: crypto.randomUUID() },
    user.cookie,
  );
  assert.equal(r.status, 409);
});
test("COD: xuất hàng một lần, chỉ ghi nhận doanh thu khi giao và thanh toán", async () => {
  const user = await customer(),
    { v } = await fixture();
  const o = (
    await request("/orders", "POST", await checkout(user, v), user.cookie)
  ).body;
  await action(o.id, "confirm");
  assert.equal(
    (await request("/orders/" + o.id + "/cancel", "POST", {}, user.cookie))
      .status,
    409,
  );
  await action(o.id, "ship");
  assert.equal(
    (
      await request(
        "/admin/orders/" + o.id + "/actions",
        "POST",
        { action: "ship" },
        adminCookie,
      )
    ).status,
    409,
  );
  assert.equal(
    (
      await request(
        "/admin/orders/" + o.id + "/actions",
        "POST",
        { action: "cancel" },
        adminCookie,
      )
    ).status,
    400,
  );
  const result = await action(o.id, "deliver");
  assert.equal(result.payment_status, "PAID");
  assert.equal(result.status, "DELIVERED");
  const report = await request("/admin/reports", "GET", undefined, adminCookie);
  assert.equal(report.body.summary.delivered_orders, 1);
  assert.equal(report.body.summary.revenue, 1300000);
  assert.equal(
    (
      await one(
        pool,
        "SELECT count(*)::integer AS n FROM inventory_movements WHERE order_id=$1 AND kind='SALE'",
        [o.id],
      )
    ).n,
    1,
  );
});
test("hàng đã xuất không tự nhập lại; phải xác nhận trả hàng thực tế", async () => {
  const user = await customer(),
    { v } = await fixture(2);
  const o = (
    await request("/orders", "POST", await checkout(user, v), user.cookie)
  ).body;
  await action(o.id, "confirm");
  await action(o.id, "ship");
  const returned = await action(
    o.id,
    "return",
    "Đã kiểm tra nhận đủ hàng thực tế tại kho",
  );
  assert.equal(returned.status, "CANCELLED");
  assert.equal(
    (await one(pool, "SELECT stock FROM variants WHERE id=$1", [v.id])).stock,
    2,
  );
});
test("phiếu nhập bình quân gia quyền; hoàn thành lặp lại không tăng tồn", async () => {
  const { p, v } = await fixture(2, 1000000);
  const r = await request(
    "/admin/inventory/receipts",
    "POST",
    {
      note: "Test",
      items: [{ variant_id: v.id, quantity: 2, unit_cost: 2000000 }],
    },
    adminCookie,
  );
  assert.equal(r.status, 201);
  assert.equal(
    (
      await request(
        "/admin/inventory/receipts/" + r.body.id + "/complete",
        "POST",
        {},
        adminCookie,
      )
    ).status,
    200,
  );
  assert.equal(
    (
      await request(
        "/admin/inventory/receipts/" + r.body.id + "/complete",
        "POST",
        {},
        adminCookie,
      )
    ).status,
    409,
  );
  assert.equal(
    (await one(pool, "SELECT cost FROM products WHERE id=$1", [p.id])).cost,
    1500000,
  );
  assert.equal(
    (await one(pool, "SELECT stock FROM variants WHERE id=$1", [v.id])).stock,
    4,
  );
});
test("chuyển khoản chỉ chờ xác nhận; Admin xác nhận và hoàn tiền khi hủy", async () => {
  const user = await customer(),
    { v } = await fixture();
  const o = (
    await request(
      "/orders",
      "POST",
      await checkout(user, v, "BANK"),
      user.cookie,
    )
  ).body;
  let r = await request(
    "/orders/" + o.id + "/payment",
    "POST",
    { result: "pending", transaction_key: crypto.randomUUID() },
    user.cookie,
  );
  assert.equal(r.body.payment_status, "PENDING");
  r = await request(
    "/orders/" + o.id + "/payment",
    "POST",
    { result: "success", transaction_key: crypto.randomUUID() },
    user.cookie,
  );
  assert.equal(r.status, 400);
  await action(o.id, "confirm_payment");
  r = await request("/orders/" + o.id + "/cancel", "POST", {}, user.cookie);
  assert.equal(r.body.payment_status, "REFUND_PENDING");
  const refunded = await action(o.id, "refund");
  assert.equal(refunded.payment_status, "REFUNDED");
});
test("khóa tài khoản hủy phiên; đặt lại mật khẩu buộc đổi trước khi mua", async () => {
  const user = await customer();
  assert.equal(
    (
      await request(
        "/admin/users/" + user.id,
        "PATCH",
        { locked: true },
        adminCookie,
      )
    ).status,
    200,
  );
  assert.equal(
    (await request("/auth/me", "GET", undefined, user.cookie)).status,
    401,
  );
  assert.equal(
    (
      await request(
        "/admin/users/" + user.id,
        "PATCH",
        { locked: false },
        adminCookie,
      )
    ).status,
    200,
  );
  assert.equal(
    (
      await request(
        "/admin/users/" + user.id + "/reset-password",
        "POST",
        { password: "NewTesting123!" },
        adminCookie,
      )
    ).status,
    200,
  );
  const email = (
    await one(pool, "SELECT email FROM users WHERE id=$1", [user.id])
  ).email;
  const r = await request("/auth/login", "POST", {
    email,
    password: "NewTesting123!",
  });
  assert.equal(r.body.must_change_password, true);
  assert.equal(
    (await request("/cart", "GET", undefined, r.cookie)).status,
    403,
  );
});
