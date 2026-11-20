import test from "node:test";
import assert from "node:assert/strict";
import { unitPrice, shippingFee, discountFor } from "../src/lib/pricing.js";
test("làm tròn giá bán, áp dụng giảm sản phẩm trước voucher", () => {
  assert.equal(
    unitPrice({ cost: 100001, margin: 0.3, discount_percent: 10 }),
    117001,
  );
  assert.equal(
    discountFor(1000000, {
      kind: "PERCENT",
      value: 20,
      min_order: 0,
      max_discount: 100000,
    }),
    100000,
  );
  assert.equal(
    discountFor(100, {
      kind: "FIXED",
      value: 500,
      min_order: 0,
      max_discount: null,
    }),
    100,
  );
});
test("phí ship làm tròn kg vượt mức và chỉ cộng phí thu hộ cho COD", () => {
  const r = {
    base_fee: 25000,
    base_weight_g: 2000,
    extra_kg_fee: 5000,
    cod_fee: 3000,
  };
  assert.equal(shippingFee(r, 2000, "COD"), 28000);
  assert.equal(shippingFee(r, 2001, "COD"), 33000);
  assert.equal(shippingFee(r, 3000, "BANK"), 30000);
});
