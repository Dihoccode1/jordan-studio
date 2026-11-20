import { clsx } from "clsx";
import { twMerge } from "tailwind-merge";
export function cn(...inputs) {
  return twMerge(clsx(inputs));
}
export const money = (value) =>
  new Intl.NumberFormat("vi-VN", {
    style: "currency",
    currency: "VND",
    maximumFractionDigits: 0,
  }).format(value || 0);
export const dateTime = (value) =>
  value
    ? new Intl.DateTimeFormat("vi-VN", {
        dateStyle: "short",
        timeStyle: "short",
        timeZone: "Asia/Ho_Chi_Minh",
      }).format(new Date(value))
    : "—";
export const statuses = {
  PENDING: "Chưa xử lý",
  CONFIRMED: "Đã xác nhận",
  DELIVERED: "Đã giao thành công",
  CANCELLED: "Đã hủy",
  UNPAID: "Chưa thanh toán",
  PAID: "Đã thanh toán",
  FAILED: "Thất bại",
  REFUND_PENDING: "Chờ hoàn tiền",
  REFUNDED: "Đã hoàn tiền",
  DRAFT: "Bản nháp",
  COMPLETED: "Hoàn thành",
  COD: "Thanh toán khi nhận hàng",
  BANK: "Chuyển khoản mô phỏng",
  GATEWAY: "Cổng thanh toán mô phỏng",
};
