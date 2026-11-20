import { LoaderCircle, PackageOpen, RefreshCw } from "lucide-react";
import { Button } from "./ui/button";
import { Badge } from "./ui/badge";
import { statuses } from "@/lib/utils";
export function Loading() {
  return (
    <div
      className="flex min-h-64 items-center justify-center gap-3 text-neutral-500"
      role="status"
    >
      <LoaderCircle className="size-5 animate-spin" />
      Đang tải dữ liệu…
    </div>
  );
}
export function ErrorState({ error, retry }) {
  return (
    <div className="py-16 text-center" role="alert">
      <p className="mb-5 text-red-700">{error?.message || "Có lỗi xảy ra."}</p>
      {retry && (
        <Button variant="outline" onClick={retry}>
          <RefreshCw />
          Thử lại
        </Button>
      )}
    </div>
  );
}
export function Empty({ title = "Chưa có dữ liệu", description, children }) {
  return (
    <div className="py-20 text-center">
      <PackageOpen className="mx-auto mb-5 size-10 text-neutral-300" />
      <h2 className="mb-2 text-xl font-semibold">{title}</h2>
      <p className="mx-auto mb-6 max-w-md text-neutral-500">{description}</p>
      {children}
    </div>
  );
}
export function Status({ value, payment = false }) {
  const label =
    payment && value === "PENDING" ? "Chờ xác nhận" : statuses[value] || value;
  const colors = {
    DELIVERED: "bg-green-50 text-green-800",
    PAID: "bg-green-50 text-green-800",
    CONFIRMED: "bg-blue-50 text-blue-800",
    CANCELLED: "bg-neutral-100 text-neutral-600",
    FAILED: "bg-red-50 text-red-800",
    REFUND_PENDING: "bg-orange-50 text-orange-800",
  };
  return (
    <Badge
      variant="secondary"
      className={
        "whitespace-nowrap rounded-md border-0 px-2.5 py-1 text-sm font-normal " +
        (colors[value] || "bg-amber-50 text-amber-800")
      }
    >
      {label}
    </Badge>
  );
}
export function Table({ headers, children }) {
  return (
    <div className="panel overflow-x-auto">
      <table className="data-table">
        <thead>
          <tr>
            {headers.map((h) => (
              <th key={h}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  );
}
export function Field({ label, children, hint }) {
  return (
    <label className="block">
      <span className="field-label">{label}</span>
      {children}
      {hint && (
        <span className="mt-1 block text-sm text-neutral-500">{hint}</span>
      )}
    </label>
  );
}
