import { assert } from "./errors.js";
export function unitPrice(product) {
  return Math.round(
    Math.round(Number(product.cost) * (1 + Number(product.margin))) *
      (1 - Number(product.discount_percent) / 100),
  );
}
export function discountFor(subtotal, voucher) {
  if (!voucher) return 0;
  assert(
    subtotal >= voucher.min_order,
    "Đơn hàng chưa đạt mức tối thiểu của voucher.",
  );
  const amount =
    voucher.kind === "PERCENT"
      ? Math.round((subtotal * voucher.value) / 100)
      : voucher.value;
  return Math.min(subtotal, amount, voucher.max_discount ?? subtotal);
}
export function shippingFee(rate, weight, method) {
  return (
    rate.base_fee +
    Math.ceil(Math.max(0, weight - rate.base_weight_g) / 1000) *
      rate.extra_kg_fee +
    (method === "COD" ? rate.cod_fee : 0)
  );
}
export const priceSQL =
  "round(round(p.cost*(1+p.margin))*(1-p.discount_percent/100))::integer";
