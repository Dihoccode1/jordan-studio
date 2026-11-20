import fs from "node:fs/promises";
const ref = (name) => ({ $ref: "#/components/schemas/" + name });
const str = (extra = {}) => ({ type: "string", ...extra });
const int = (extra = {}) => ({ type: "integer", minimum: 0, ...extra });
const uuid = str({ format: "uuid" });
const bool = { type: "boolean" };
const obj = (properties, required = []) => ({
  type: "object",
  properties,
  required,
});
const array = (items) => ({ type: "array", items });
const schemas = {
  Error: obj({ error: obj({ code: str(), message: str() }, ["message"]) }, [
    "error",
  ]),
  User: obj({
    id: uuid,
    email: str({ format: "email" }),
    name: str(),
    phone: str(),
    address: ref("Recipient"),
    role: str({ enum: ["USER", "ADMIN"] }),
    locked: bool,
    must_change_password: bool,
  }),
  Login: obj(
    {
      email: str({ format: "email" }),
      password: str({ minLength: 8, maxLength: 128 }),
    },
    ["email", "password"],
  ),
  Register: obj(
    {
      email: str({ format: "email" }),
      password: str({ minLength: 8, maxLength: 128 }),
      name: str({ minLength: 2 }),
      phone: str({ pattern: "^0\\d{9}$" }),
    },
    ["email", "password", "name", "phone"],
  ),
  Variant: obj({
    id: uuid,
    product_id: uuid,
    sku: str(),
    size: { type: "number", minimum: 20, maximum: 60 },
    color: str(),
    weight_g: int({ minimum: 1 }),
    stock: int(),
    reserved: int(),
    available: int(),
    low_stock: int(),
  }),
  Product: obj({
    id: uuid,
    category_id: uuid,
    code: str(),
    slug: str(),
    name: str(),
    description: str(),
    images: array(str()),
    price: int(),
    original_price: int(),
    discount_percent: { type: "number" },
    active: bool,
    featured: bool,
    category_name: str(),
    category_slug: str(),
    variants: array(ref("Variant")),
  }),
  ProductWrite: obj(
    {
      category_id: uuid,
      code: str(),
      slug: str({ pattern: "^[a-z0-9-]+$" }),
      name: str(),
      description: str(),
      images: array(str()),
      margin: { type: "number", minimum: 0, maximum: 10 },
      discount_percent: { type: "number", minimum: 0, maximum: 100 },
      active: bool,
      featured: bool,
      variants: array(
        obj(
          {
            sku: str(),
            size: { type: "number" },
            color: str(),
            weight_g: int({ minimum: 1 }),
          },
          ["sku", "size", "color"],
        ),
      ),
    },
    ["category_id", "code", "slug", "name", "images", "variants"],
  ),
  Category: obj({ id: uuid, name: str(), slug: str() }),
  CartItem: obj({
    variant_id: uuid,
    product_id: uuid,
    name: str(),
    slug: str(),
    images: array(str()),
    size: { type: "number" },
    color: str(),
    quantity: int({ minimum: 1, maximum: 99 }),
    available: int(),
    unit_price: int(),
    weight_g: int(),
    active: bool,
  }),
  Recipient: obj(
    {
      name: str({ minLength: 2, maxLength: 100 }),
      phone: str({ pattern: "^0\\d{9}$" }),
      province: str({ minLength: 2, maxLength: 100 }),
      ward: str({ minLength: 2, maxLength: 100 }),
      address: str({ minLength: 5, maxLength: 300 }),
    },
    ["name", "phone", "province", "ward", "address"],
  ),
  Checkout: obj(
    {
      recipient: ref("Recipient"),
      payment_method: str({ enum: ["COD", "BANK", "GATEWAY"] }),
      voucher_code: str({ maxLength: 40 }),
      note: str({ maxLength: 500 }),
    },
    ["recipient", "payment_method"],
  ),
  CreateOrder: {
    allOf: [
      ref("Checkout"),
      obj({ request_key: uuid, expected_total: int() }, [
        "request_key",
        "expected_total",
      ]),
    ],
  },
  Quote: obj({
    subtotal: int(),
    discount: int(),
    shipping_fee: int(),
    total: int(),
    weight_g: int(),
    items: array(obj({ variant_id: uuid, quantity: int(), unit_price: int() })),
  }),
  OrderItem: obj({
    id: uuid,
    variant_id: uuid,
    product_name: str(),
    sku: str(),
    size: { type: "number" },
    color: str(),
    image: str(),
    quantity: int(),
    unit_price: int(),
    unit_cost: { type: "number" },
  }),
  Order: obj({
    id: uuid,
    code: str(),
    user_id: uuid,
    status: str({ enum: ["PENDING", "CONFIRMED", "DELIVERED", "CANCELLED"] }),
    payment_method: str({ enum: ["COD", "BANK", "GATEWAY"] }),
    payment_status: str({
      enum: [
        "UNPAID",
        "PENDING",
        "PAID",
        "FAILED",
        "REFUND_PENDING",
        "REFUNDED",
      ],
    }),
    recipient: ref("Recipient"),
    subtotal: int(),
    discount: int(),
    shipping_fee: int(),
    total: int(),
    voucher_code: { type: ["string", "null"] },
    note: str(),
    created_at: str({ format: "date-time" }),
    expires_at: { type: ["string", "null"], format: "date-time" },
    shipped_at: { type: ["string", "null"], format: "date-time" },
    items: array(ref("OrderItem")),
    events: array(
      obj({
        action: str(),
        note: str(),
        created_at: str({ format: "date-time" }),
      }),
    ),
    payments: array(obj({ status: str(), amount: int(), provider: str() })),
  }),
  ReceiptWrite: obj(
    {
      note: str({ maxLength: 500 }),
      items: array(
        obj(
          {
            variant_id: uuid,
            quantity: int({ minimum: 1, maximum: 100000 }),
            unit_cost: int({ minimum: 1, maximum: 100000000 }),
          },
          ["variant_id", "quantity", "unit_cost"],
        ),
      ),
    },
    ["items"],
  ),
  Voucher: obj(
    {
      id: uuid,
      code: str(),
      kind: str({ enum: ["PERCENT", "FIXED"] }),
      value: int({ minimum: 1 }),
      min_order: int(),
      max_discount: { type: ["integer", "null"], minimum: 1 },
      max_uses: int({ minimum: 1 }),
      used_count: int({ readOnly: true }),
      starts_at: str({ format: "date-time" }),
      ends_at: str({ format: "date-time" }),
      active: bool,
    },
    [
      "code",
      "kind",
      "value",
      "min_order",
      "max_discount",
      "max_uses",
      "starts_at",
      "ends_at",
      "active",
    ],
  ),
  ShippingRate: obj(
    {
      id: uuid,
      zone: str(),
      name: str(),
      provinces: array(str()),
      base_weight_g: int({ minimum: 1 }),
      base_fee: int(),
      extra_kg_fee: int(),
      cod_fee: int(),
    },
    [
      "zone",
      "name",
      "provinces",
      "base_weight_g",
      "base_fee",
      "extra_kg_fee",
      "cod_fee",
    ],
  ),
};
const paths = {};
function op(
  path,
  method,
  summary,
  {
    body,
    response = obj({ ok: bool }),
    public: open = false,
    params = [],
    created = false,
    tag = "Admin",
  } = {},
) {
  const operation = {
    tags: [tag],
    summary,
    operationId: method + "_" + path.replaceAll(/[{}\/:-]/g, "_"),
    security: open ? [] : [{ sessionCookie: [] }],
    parameters: [
      ...(path.includes("{")
        ? [...path.matchAll(/\{(\w+)\}/g)].map((m) => ({
            name: m[1],
            in: "path",
            required: true,
            schema: m[1] === "slug" ? str() : uuid,
          }))
        : []),
      ...params.map(([name, schema]) => ({ name, in: "query", schema })),
    ],
    responses: {
      [created ? "201" : "200"]: {
        description: "Thành công",
        content: { "application/json": { schema: response } },
      },
      400: {
        description: "Dữ liệu không hợp lệ",
        content: { "application/json": { schema: ref("Error") } },
      },
      401: { description: "Chưa đăng nhập hoặc phiên hết hạn" },
      403: { description: "Không đủ quyền hoặc cần đổi mật khẩu" },
      404: { description: "Không tìm thấy hoặc không thuộc tài khoản" },
      409: {
        description:
          "Xung đột trạng thái, giá thay đổi, hết hàng hoặc mã trùng",
      },
    },
  };
  if (body)
    operation.requestBody = {
      required: true,
      content: { "application/json": { schema: body } },
    };
  (paths[path] ??= {})[method] = operation;
}
op("/health", "get", "Kiểm tra kết nối API và PostgreSQL", {
  public: true,
  tag: "System",
});
op("/auth/register", "post", "Đăng ký và tạo phiên", {
  body: ref("Register"),
  response: ref("User"),
  public: true,
  created: true,
  tag: "Auth",
});
op("/auth/login", "post", "Đăng nhập email; trả cookie HttpOnly", {
  body: ref("Login"),
  response: ref("User"),
  public: true,
  tag: "Auth",
});
op("/auth/me", "get", "Thông tin phiên hiện tại", {
  response: ref("User"),
  tag: "Auth",
});
op("/auth/logout", "post", "Thu hồi phiên đăng nhập", {
  public: true,
  tag: "Auth",
});
op("/auth/profile", "patch", "Cập nhật thông tin và địa chỉ mặc định", {
  body: obj(
    {
      name: str(),
      phone: str(),
      address: obj({ province: str(), ward: str(), address: str() }),
    },
    ["name", "phone"],
  ),
  response: ref("User"),
  tag: "Auth",
});
op("/auth/password", "post", "Đổi mật khẩu và thu hồi toàn bộ phiên", {
  body: obj(
    {
      current_password: str(),
      new_password: str({ minLength: 8, maxLength: 128 }),
    },
    ["current_password", "new_password"],
  ),
  tag: "Auth",
});
op("/categories", "get", "Danh mục sản phẩm", {
  public: true,
  response: array(ref("Category")),
  tag: "Catalog",
});
op("/shipping-rates", "get", "Biểu phí vận chuyển mô phỏng", {
  public: true,
  response: array(ref("ShippingRate")),
  tag: "Catalog",
});
op("/products", "get", "Tìm, lọc, sắp xếp và phân trang sản phẩm", {
  public: true,
  tag: "Catalog",
  params: [
    ["q", str()],
    ["category", str()],
    ["min", int()],
    ["max", int()],
    ["page", int({ minimum: 1 })],
    ["limit", int({ minimum: 1, maximum: 48 })],
    ["sort", str({ enum: ["newest", "price_asc", "price_desc", "name"] })],
    ["featured", str({ enum: ["true", "false"] })],
  ],
  response: obj({
    items: array(ref("Product")),
    total: int(),
    page: int(),
    pages: int(),
  }),
});
op("/products/{slug}", "get", "Chi tiết và tồn khả dụng các size/màu", {
  public: true,
  response: ref("Product"),
  tag: "Catalog",
});
op("/cart", "get", "Giỏ hàng của tài khoản hiện tại", {
  response: array(ref("CartItem")),
  tag: "Cart",
});
op("/cart/{variantId}", "put", "Đặt số lượng tuyệt đối cho một SKU", {
  body: obj({ quantity: int({ minimum: 1, maximum: 99 }) }, ["quantity"]),
  response: array(ref("CartItem")),
  tag: "Cart",
});
op("/cart/{variantId}", "delete", "Xóa SKU khỏi giỏ", {
  response: array(ref("CartItem")),
  tag: "Cart",
});
op("/orders/quote", "post", "Tính lại giá, voucher và phí ship tại backend", {
  body: ref("Checkout"),
  response: ref("Quote"),
  tag: "Orders",
});
op("/orders", "post", "Tạo đơn, giữ tồn, idempotency theo request_key", {
  body: ref("CreateOrder"),
  response: ref("Order"),
  created: true,
  tag: "Orders",
});
op("/orders", "get", "Đơn tài khoản hiện tại mới nhất trước, 20 đơn/trang", {
  response: array(ref("Order")),
  params: [["page", int({ minimum: 1 })]],
  tag: "Orders",
});
op("/orders/{id}", "get", "Chi tiết đơn thuộc tài khoản", {
  response: ref("Order"),
  tag: "Orders",
});
op("/orders/{id}/cancel", "post", "User hủy đơn PENDING và giải phóng hàng", {
  response: ref("Order"),
  tag: "Orders",
});
op(
  "/orders/{id}/payment",
  "post",
  "Mô phỏng gateway hoặc báo đã chuyển khoản",
  {
    body: obj(
      {
        result: str({ enum: ["success", "failure", "pending"] }),
        transaction_key: uuid,
      },
      ["result", "transaction_key"],
    ),
    response: ref("Order"),
    tag: "Orders",
  },
);
op("/admin/users", "get", "Danh sách tài khoản, tối đa 500", {
  response: array(ref("User")),
});
op("/admin/users", "post", "Tạo tài khoản khách hàng có mật khẩu tạm", {
  body: ref("Register"),
  response: ref("User"),
  created: true,
});
op("/admin/users/{id}", "patch", "Khóa/mở khóa khách hàng", {
  body: obj({ locked: bool }, ["locked"]),
});
op(
  "/admin/users/{id}/reset-password",
  "post",
  "Đặt mật khẩu tạm, thu hồi phiên và bắt buộc đổi",
  {
    body: obj({ password: str({ minLength: 8, maxLength: 128 }) }, [
      "password",
    ]),
  },
);
op("/admin/categories", "post", "Thêm danh mục", {
  body: obj({ name: str(), slug: str() }, ["name", "slug"]),
  response: ref("Category"),
  created: true,
});
op("/admin/categories/{id}", "patch", "Sửa tên danh mục", {
  body: obj({ name: str() }, ["name"]),
  response: ref("Category"),
});
op("/admin/products", "get", "Toàn bộ sản phẩm, gồm giá vốn và sản phẩm ẩn", {
  response: array({
    allOf: [
      ref("Product"),
      obj({ cost: { type: "number" }, margin: { type: "number" } }),
    ],
  }),
});
op("/admin/products", "post", "Tạo sản phẩm và các SKU tồn 0", {
  body: ref("ProductWrite"),
  response: ref("Product"),
  created: true,
});
op(
  "/admin/products/{id}",
  "patch",
  "Sửa thông tin, ảnh, lợi nhuận, giảm giá, hiển thị",
  {
    body: {
      ...schemas.ProductWrite,
      required: [],
      properties: Object.fromEntries(
        Object.entries(schemas.ProductWrite.properties).filter(
          ([k]) => k !== "variants",
        ),
      ),
    },
    response: ref("Product"),
  },
);
op(
  "/admin/products/{id}",
  "delete",
  "Xóa nếu chưa dùng; chuyển ẩn nếu có lịch sử hoặc tham chiếu",
);
op(
  "/admin/products/{id}/variants",
  "post",
  "Thêm biến thể size/màu, tồn khởi tạo 0",
  {
    body: obj(
      {
        sku: str(),
        size: { type: "number" },
        color: str(),
        weight_g: int({ minimum: 1 }),
      },
      ["sku", "size", "color"],
    ),
    response: ref("Variant"),
    created: true,
  },
);
op("/admin/variants/{id}", "patch", "Cấu hình cân nặng và ngưỡng cảnh báo", {
  body: obj({ low_stock: int(), weight_g: int({ minimum: 1 }) }, [
    "low_stock",
    "weight_g",
  ]),
  response: ref("Variant"),
});
op("/admin/media", "post", "Tải PNG/JPEG/WebP, giới hạn 2 MB", {
  created: true,
  response: obj({ url: str() }),
});
paths["/admin/media"].post.requestBody = {
  required: true,
  content: {
    "multipart/form-data": {
      schema: obj({ file: str({ format: "binary" }) }, ["file"]),
    },
  },
};
op("/admin/orders", "get", "Lọc đơn và sắp xếp địa chỉ, tối đa 500", {
  response: array(ref("Order")),
  params: [
    ["q", str()],
    [
      "status",
      str({ enum: ["PENDING", "CONFIRMED", "DELIVERED", "CANCELLED"] }),
    ],
    ["from", str({ format: "date" })],
    ["to", str({ format: "date" })],
    ["sort", str({ enum: ["newest", "ward"] })],
  ],
});
op("/admin/orders/{id}", "get", "Chi tiết đơn, lịch sử và thanh toán", {
  response: ref("Order"),
});
op(
  "/admin/orders/{id}/actions",
  "post",
  "Xử lý đơn theo trạng thái, có khóa giao dịch",
  {
    body: obj(
      {
        action: str({
          enum: [
            "confirm",
            "ship",
            "deliver",
            "cancel",
            "confirm_payment",
            "refund",
            "return",
          ],
        }),
        note: str({ maxLength: 500 }),
      },
      ["action"],
    ),
    response: ref("Order"),
  },
);
for (const [path, schema] of [
  ["vouchers", "Voucher"],
  ["shipping-rates", "ShippingRate"],
]) {
  op("/admin/" + path, "get", "Danh sách " + path, {
    response: array(ref(schema)),
  });
  op("/admin/" + path, "post", "Tạo " + path, {
    body: ref(schema),
    response: ref(schema),
    created: true,
  });
  op("/admin/" + path + "/{id}", "patch", "Cập nhật " + path, {
    body: ref(schema),
    response: ref(schema),
  });
}
op("/admin/inventory", "get", "Tồn hiện tại/quá khứ và cấu hình SKU", {
  params: [["at", str({ format: "date-time" })]],
  response: array({
    allOf: [
      ref("Variant"),
      obj({ name: str(), stock_at: int(), cost: { type: "number" } }),
    ],
  }),
});
op("/admin/inventory/movements", "get", "Sổ nhập xuất mới nhất, tối đa 500", {
  params: [["variant_id", uuid]],
  response: array(
    obj({
      variant_id: uuid,
      kind: str({ enum: ["OPENING", "RECEIPT", "SALE", "RETURN"] }),
      quantity: { type: "integer" },
      sku: str(),
      created_at: str({ format: "date-time" }),
    }),
  ),
});
op("/admin/inventory/receipts", "get", "Phiếu nhập và các dòng hàng", {
  response: array(
    obj({
      id: uuid,
      code: str(),
      status: str({ enum: ["DRAFT", "COMPLETED"] }),
      items: schemas.ReceiptWrite.properties.items,
    }),
  ),
});
op("/admin/inventory/receipts", "post", "Tạo phiếu nhập nháp", {
  body: ref("ReceiptWrite"),
  created: true,
});
op("/admin/inventory/receipts/{id}", "put", "Sửa nội dung phiếu DRAFT", {
  body: ref("ReceiptWrite"),
});
op(
  "/admin/inventory/receipts/{id}/complete",
  "post",
  "Hoàn thành phiếu, nhập kho và bình quân giá vốn",
);
op(
  "/admin/reports",
  "get",
  "Doanh thu, nhập xuất, bán chạy, tồn nhiều và cảnh báo",
  {
    params: [
      ["from", str({ format: "date" })],
      ["to", str({ format: "date" })],
      ["group", str({ enum: ["day", "month", "year"] })],
    ],
    response: obj({
      summary: obj({
        revenue: int(),
        shipping_collected: int(),
        collected: int(),
        delivered_orders: int(),
      }),
      status: array(obj({ status: str(), count: int() })),
      series: array(obj({ date: str(), revenue: int(), orders: int() })),
      bestsellers: array(
        obj({ name: str(), quantity: int(), gross_sales: int() }),
      ),
      stock: array(obj({ name: str(), stock: int(), reserved: int() })),
      movements: array(
        obj({ sku: str(), received: int(), shipped: int(), returned: int() }),
      ),
      low_stock_count: int(),
      definitions: obj({ revenue: str(), bestsellers: str() }),
    }),
  },
);
op("/admin/audit", "get", "Nhật ký thao tác quản trị, tối đa 200", {
  response: array(
    obj({
      action: str(),
      actor_id: uuid,
      entity_id: str(),
      details: obj({}),
      created_at: str({ format: "date-time" }),
    }),
  ),
});
paths["/media/{id}"] = {
  get: {
    summary: "Ảnh sản phẩm đã tải lên",
    operationId: "get_media",
    security: [],
    parameters: [{ name: "id", in: "path", required: true, schema: uuid }],
    responses: {
      200: {
        description: "Ảnh",
        content: {
          "image/png": { schema: str({ format: "binary" }) },
          "image/jpeg": { schema: str({ format: "binary" }) },
          "image/webp": { schema: str({ format: "binary" }) },
        },
      },
      404: { description: "Không tìm thấy ảnh" },
    },
  },
};
const spec = {
  openapi: "3.1.0",
  info: {
    title: "Jordan Studio API",
    version: "1.0.0",
    description:
      "API đồ án React/Express/PostgreSQL. Thanh toán và giao hàng mô phỏng. Request ghi dữ liệu từ trình duyệt phải có Origin thuộc WEB_ORIGIN. Các đường dẫn /admin yêu cầu vai trò ADMIN. Giá trị tiền là VND. Không dùng dữ liệu ngân hàng thật.",
  },
  servers: [
    { url: "http://127.0.0.1:4000/api", description: "Local development" },
    { url: "/api", description: "Same-origin deployment" },
  ],
  paths,
  components: {
    securitySchemes: {
      sessionCookie: { type: "apiKey", in: "cookie", name: "jordan_session" },
    },
    schemas,
  },
};
await fs.writeFile("docs/openapi.json", JSON.stringify(spec, null, 2) + "\n");
console.log(Object.keys(paths).length, "paths documented");
