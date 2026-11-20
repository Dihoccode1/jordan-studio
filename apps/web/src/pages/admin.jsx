import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  Plus,
  Search,
  Pencil,
  Eye,
  EyeOff,
  Trash2,
  Download,
  Package,
  ShoppingBag,
  Wallet,
  TriangleAlert,
  Settings2,
  FileCheck2,
  Upload,
  Layers,
} from "lucide-react";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from "recharts";
import { toast } from "sonner";
import { api, imageUrl } from "@/lib/api";
import { useQuery } from "@/lib/state";
import { money, dateTime, statuses } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Field,
  Loading,
  ErrorState,
  Empty,
  Status,
  Table,
} from "@/components/common";
function Header({ title, description, children }) {
  return (
    <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
      <div>
        <p className="eyebrow mb-2 text-neutral-400">Jordan Studio / Admin</p>
        <h1 className="text-3xl font-semibold tracking-tight">{title}</h1>
        {description && (
          <p className="mt-2 text-sm text-neutral-500">{description}</p>
        )}
      </div>
      <div className="flex flex-wrap gap-3">{children}</div>
    </div>
  );
}
function QueryState({ q, children }) {
  return q.loading ? (
    <Loading />
  ) : q.error ? (
    <ErrorState error={q.error} retry={q.reload} />
  ) : (
    children
  );
}
function Editor({ title, description, fields, initial, onSave, onClose }) {
  const [data, setData] = useState(initial),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  async function save(e) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await onSave(data);
      toast.success("Đã lưu thay đổi.");
      onClose();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <Dialog open onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>
            {description || "Kiểm tra thông tin trước khi lưu."}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={save} className="form-grid">
          {fields.map((f) => (
            <Field key={f.key} label={f.label} hint={f.hint}>
              {f.type === "checkbox" ? (
                <input
                  className="size-4 accent-black"
                  type="checkbox"
                  checked={!!data[f.key]}
                  onChange={(e) =>
                    setData({ ...data, [f.key]: e.target.checked })
                  }
                />
              ) : f.type === "select" ? (
                <select
                  required={f.required !== false}
                  className="native-select w-full"
                  value={data[f.key] ?? ""}
                  onChange={(e) =>
                    setData({ ...data, [f.key]: e.target.value })
                  }
                >
                  {f.options.map(([v, label]) => (
                    <option key={v} value={v}>
                      {label}
                    </option>
                  ))}
                </select>
              ) : f.type === "textarea" ? (
                <Textarea
                  rows={f.rows || 3}
                  required={f.required !== false}
                  value={data[f.key] ?? ""}
                  onChange={(e) =>
                    setData({ ...data, [f.key]: e.target.value })
                  }
                />
              ) : (
                <Input
                  type={f.type || "text"}
                  required={f.required !== false}
                  value={data[f.key] ?? ""}
                  min={f.min}
                  max={f.max}
                  step={f.step}
                  minLength={f.minLength}
                  maxLength={f.maxLength}
                  disabled={f.disabled}
                  onChange={(e) =>
                    setData({
                      ...data,
                      [f.key]:
                        f.type === "number"
                          ? e.target.value === ""
                            ? ""
                            : Number(e.target.value)
                          : e.target.value,
                    })
                  }
                />
              )}
            </Field>
          ))}
          {error && (
            <p role="alert" className="text-sm text-red-700">
              {error}
            </p>
          )}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              Đóng
            </Button>
            <Button disabled={busy}>
              {busy ? "Đang lưu…" : "Lưu thay đổi"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
function Confirm({ title, description, onConfirm, onClose }) {
  const [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  return (
    <Dialog open onOpenChange={(v) => !v && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        {error && (
          <p role="alert" className="text-red-700">
            {error}
          </p>
        )}
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Đóng
          </Button>
          <Button
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              try {
                await onConfirm();
                toast.success("Đã cập nhật.");
                onClose();
              } catch (e) {
                setError(e.message);
              } finally {
                setBusy(false);
              }
            }}
          >
            {busy ? "Đang xử lý…" : "Xác nhận"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
function exportCSV(name, rows) {
  if (!rows.length) {
    toast.info("Chưa có dữ liệu để xuất.");
    return;
  }
  const keys = Object.keys(rows[0]);
  const safe = (v) => {
    const text = String(v ?? "");
    return (
      '"' +
      (/^[=+\-@\t\r]/.test(text) ? "'" : "") +
      text.replaceAll('"', '""') +
      '"'
    );
  };
  const csv =
    "\uFEFF" +
    [
      keys.map(safe).join(","),
      ...rows.map((r) =>
        keys
          .map((k) =>
            safe(typeof r[k] === "object" ? JSON.stringify(r[k]) : r[k]),
          )
          .join(","),
      ),
    ].join("\r\n");
  const url = URL.createObjectURL(
    new Blob([csv], { type: "text/csv;charset=utf-8" }),
  );
  const a = document.createElement("a");
  a.href = url;
  a.download = name + ".csv";
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export function Dashboard() {
  const q = useQuery("/admin/reports");
  const data = q.data;
  const pending = data?.status.find((x) => x.status === "PENDING")?.count || 0;
  return (
    <>
      <Header
        title="Tổng quan cửa hàng"
        description="Theo dõi đơn hàng, doanh thu và tồn kho trong cùng một nơi."
      >
        <Button variant="outline" asChild>
          <Link to="/">Xem cửa hàng</Link>
        </Button>
        <Button asChild>
          <Link to="/admin/products">
            <Plus />
            Quản lý sản phẩm
          </Link>
        </Button>
      </Header>
      <QueryState q={q}>
        {data && (
          <>
            <div className="mb-7 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              {[
                [
                  Wallet,
                  "Doanh thu tiền hàng",
                  money(data.summary.revenue),
                  "Đơn đã giao và đã thanh toán",
                ],
                [
                  ShoppingBag,
                  "Đơn chờ xử lý",
                  pending,
                  "Cần kiểm tra và xác nhận",
                ],
                [
                  Package,
                  "Đơn giao thành công",
                  data.summary.delivered_orders,
                  "Toàn bộ thời gian",
                ],
                [
                  TriangleAlert,
                  "SKU sắp hết hàng",
                  data.low_stock_count,
                  "Theo ngưỡng cảnh báo cấu hình",
                ],
              ].map(([Icon, label, value, hint]) => (
                <div className="stat-card" key={label}>
                  <div className="flex justify-between gap-3 text-sm text-neutral-500">
                    <span>{label}</span>
                    <Icon className="size-4" />
                  </div>
                  <p className="mb-3 mt-5 text-3xl font-semibold tracking-tight">
                    {value}
                  </p>
                  <p className="text-sm text-neutral-400">{hint}</p>
                </div>
              ))}
            </div>
            <div className="mb-7 grid gap-6 xl:grid-cols-[1.5fr_1fr]">
              <div className="panel p-6">
                <div className="mb-8 flex items-center justify-between">
                  <h2 className="font-semibold">Doanh thu theo ngày</h2>
                  <span className="text-sm text-neutral-400">VNĐ</span>
                </div>
                <RevenueChart data={data.series} />
              </div>
              <div className="panel p-6">
                <h2 className="mb-6 font-semibold">Trạng thái đơn hàng</h2>
                <div className="space-y-6">
                  {["PENDING", "CONFIRMED", "DELIVERED", "CANCELLED"].map(
                    (status) => (
                      <div key={status} className="flex justify-between gap-4">
                        <Status value={status} />
                        <span className="font-semibold">
                          {data.status.find((s) => s.status === status)
                            ?.count || 0}
                        </span>
                      </div>
                    ),
                  )}
                </div>
                <Button variant="outline" className="mt-7 w-full" asChild>
                  <Link to="/admin/orders">Xem tất cả đơn hàng</Link>
                </Button>
              </div>
            </div>
            <div className="grid gap-6 xl:grid-cols-2">
              <div className="panel p-6">
                <h2 className="mb-5 font-semibold">Sản phẩm bán chạy</h2>
                {data.bestsellers.length ? (
                  data.bestsellers.slice(0, 5).map((p) => (
                    <div
                      key={p.id}
                      className="flex items-center gap-4 border-b py-3 last:border-0"
                    >
                      <img
                        className="size-14 bg-neutral-100 object-contain"
                        src={imageUrl(p.images[0])}
                        alt=""
                      />
                      <div className="flex-1 text-sm font-medium">{p.name}</div>
                      <span className="text-sm">{p.quantity} đôi</span>
                    </div>
                  ))
                ) : (
                  <Empty
                    title="Chưa có đơn giao thành công"
                    description="Báo cáo sẽ cập nhật sau khi đơn được giao và thanh toán."
                  />
                )}
              </div>
              <div className="panel p-6">
                <h2 className="mb-5 font-semibold">Tồn kho theo sản phẩm</h2>
                {data.stock.map((p) => (
                  <div
                    key={p.id}
                    className="flex items-center gap-4 border-b py-3 last:border-0"
                  >
                    <img
                      className="size-14 bg-neutral-100 object-contain"
                      src={imageUrl(p.images[0])}
                      alt=""
                    />
                    <div className="flex-1">
                      <p className="text-sm font-medium">{p.name}</p>
                      <p className="mt-1 text-sm text-neutral-400">
                        Đang giữ {p.reserved} đôi
                      </p>
                    </div>
                    <span className="text-sm">{p.stock} đôi</span>
                  </div>
                ))}
              </div>
            </div>
          </>
        )}
      </QueryState>
    </>
  );
}
function RevenueChart({ data }) {
  return data.length ? (
    <div className="h-64 min-w-0">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data}>
          <defs>
            <linearGradient id="revenueFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#171717" stopOpacity={0.15} />
              <stop offset="100%" stopColor="#171717" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#eee" />
          <XAxis
            dataKey="date"
            tick={{ fontSize: 12 }}
            tickLine={false}
            axisLine={false}
          />
          <YAxis
            tickFormatter={(x) =>
              x >= 1e6 ? x / 1e6 + "tr" : x >= 1e3 ? x / 1e3 + "k" : x
            }
            tick={{ fontSize: 12 }}
            tickLine={false}
            axisLine={false}
          />
          <Tooltip
            formatter={(v) => money(v)}
            labelFormatter={(v) => "Ngày " + v}
          />
          <Area
            type="monotone"
            dataKey="revenue"
            name="Doanh thu"
            stroke="#171717"
            strokeWidth={2}
            fill="url(#revenueFill)"
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  ) : (
    <div className="flex h-64 items-center justify-center text-sm text-neutral-400">
      Chưa có doanh thu trong khoảng thời gian này.
    </div>
  );
}
export function AdminProducts() {
  const q = useQuery("/admin/products"),
    cats = useQuery("/categories");
  const [search, setSearch] = useState(""),
    [edit, setEdit] = useState(null),
    [remove, setRemove] = useState(null),
    [category, setCategory] = useState(false),
    [sku, setSku] = useState(null),
    [uploadBusy, setUploadBusy] = useState(false),
    [uploaded, setUploaded] = useState("");
  const categoryOptions = cats.data?.map((c) => [c.id, c.name]) || [];
  const fields = [
    { key: "name", label: "Tên sản phẩm" },
    { key: "code", label: "Mã sản phẩm" },
    {
      key: "slug",
      label: "Đường dẫn",
      hint: "Chữ thường, số và dấu gạch ngang.",
    },
    {
      key: "category_id",
      label: "Danh mục",
      type: "select",
      options: categoryOptions,
    },
    { key: "description", label: "Mô tả", type: "textarea", required: false },
    {
      key: "image",
      label: "URL hình ảnh",
      hint: "Dùng đường dẫn ảnh đã tải lên hoặc URL HTTPS.",
      required: false,
    },
    {
      key: "margin_pct",
      label: "Tỷ lệ lợi nhuận (%)",
      type: "number",
      min: 0,
      max: 1000,
      step: 0.1,
    },
    {
      key: "discount_percent",
      label: "Giảm giá sản phẩm (%)",
      type: "number",
      min: 0,
      max: 100,
      step: 0.1,
    },
    { key: "active", label: "Hiển thị trên cửa hàng", type: "checkbox" },
    { key: "featured", label: "Sản phẩm nổi bật", type: "checkbox" },
    ...(!edit?.id
      ? [
          {
            key: "sizes",
            label: "Các size EU",
            hint: "Phân cách bằng dấu phẩy, ví dụ 38, 39, 40, 40.5, 41.",
          },
          { key: "color", label: "Phối màu" },
          {
            key: "weight_g",
            label: "Khối lượng đóng gói mỗi đôi (g)",
            type: "number",
            min: 1,
            max: 30000,
          },
        ]
      : []),
  ];
  return (
    <>
      <Header
        title="Sản phẩm"
        description="Thông tin giày, phối màu, size và giá bán."
      >
        <Button variant="outline" onClick={() => setCategory(true)}>
          <Layers />
          Danh mục
        </Button>
        <Button
          onClick={() => {
            setUploaded("");
            setEdit({
              name: "",
              code: "",
              slug: "",
              category_id: categoryOptions[0]?.[0] || "",
              description: "",
              image: "",
              margin_pct: 30,
              discount_percent: 0,
              active: false,
              featured: false,
              sizes: "38,39,40,41,42,43",
              color: "Trắng / Đen",
              weight_g: 1200,
            });
          }}
        >
          <Plus />
          Thêm sản phẩm
        </Button>
      </Header>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-4">
        <Input
          aria-label="Tìm sản phẩm"
          className="max-w-sm bg-white"
          placeholder="Tìm tên hoặc mã sản phẩm…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <label className="flex cursor-pointer items-center gap-2 text-sm">
          <Upload className="size-4" />
          {uploadBusy ? "Đang tải ảnh…" : "Tải ảnh lên"}
          <input
            type="file"
            accept="image/png,image/jpeg,image/webp"
            className="sr-only"
            disabled={uploadBusy}
            onChange={async (e) => {
              const f = e.target.files[0];
              if (!f) return;
              setUploadBusy(true);
              try {
                const fd = new FormData();
                fd.set("file", f);
                const r = await api("/admin/media", {
                  method: "POST",
                  body: fd,
                });
                setUploaded(r.url);
                await navigator.clipboard?.writeText(r.url).catch(() => {});
                toast.success("Đã tải ảnh. Đường dẫn hiển thị bên dưới.");
              } catch (e) {
                toast.error(e.message);
              } finally {
                setUploadBusy(false);
              }
            }}
          />
        </label>
      </div>
      {uploaded && (
        <p className="mb-5 rounded border bg-white p-3 text-sm">
          Đường dẫn ảnh vừa tải: <code>{uploaded}</code>
        </p>
      )}
      <QueryState q={q}>
        {q.data && (
          <Table
            headers={[
              "Sản phẩm",
              "Danh mục",
              "Giá vốn / Lợi nhuận",
              "Giá bán",
              "Trạng thái",
              "Thao tác",
            ]}
          >
            {q.data
              .filter((p) =>
                (p.name + p.code).toLowerCase().includes(search.toLowerCase()),
              )
              .map((p) => (
                <tr key={p.id}>
                  <td>
                    <div className="flex items-center gap-3">
                      <img
                        src={imageUrl(p.images[0])}
                        className="size-14 shrink-0 bg-neutral-100 object-contain"
                        alt=""
                      />
                      <div>
                        <p className="min-w-36 font-medium">{p.name}</p>
                        <p className="mt-1 text-neutral-400">
                          {p.code} · {p.variants.length} SKU
                        </p>
                      </div>
                    </div>
                  </td>
                  <td>{p.category_name}</td>
                  <td>
                    <p>{money(p.cost)}</p>
                    <p className="mt-1 text-neutral-400">
                      {Math.round(p.margin * 10000) / 100}%
                    </p>
                  </td>
                  <td className="whitespace-nowrap">
                    {money(p.price)}
                    {p.discount_percent > 0 && (
                      <p className="mt-1 text-neutral-400">
                        Giảm {p.discount_percent}%
                      </p>
                    )}
                  </td>
                  <td>
                    <span
                      className={
                        p.active ? "text-green-700" : "text-neutral-400"
                      }
                    >
                      {p.active ? "Hiển thị" : "Đang ẩn"}
                    </span>
                  </td>
                  <td>
                    <div className="flex gap-1">
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label={"Sửa " + p.name}
                        onClick={() =>
                          setEdit({
                            ...p,
                            image: p.images[0] || "",
                            margin_pct: Math.round(p.margin * 10000) / 100,
                          })
                        }
                      >
                        <Pencil className="size-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label={"Thêm SKU " + p.name}
                        onClick={() => setSku(p)}
                      >
                        <Plus className="size-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label={"Xóa hoặc ẩn " + p.name}
                        onClick={() => setRemove(p)}
                      >
                        <Trash2 className="size-4" />
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
          </Table>
        )}
      </QueryState>
      {edit && (
        <Editor
          title={edit.id ? "Sửa sản phẩm" : "Thêm sản phẩm"}
          initial={edit}
          fields={fields}
          onClose={() => setEdit(null)}
          onSave={async (x) => {
            const body = {
              name: x.name,
              code: x.code,
              slug: x.slug,
              category_id: x.category_id,
              description: x.description,
              images: x.image ? [x.image] : [],
              margin: x.margin_pct / 100,
              discount_percent: x.discount_percent,
              active: x.active,
              featured: x.featured,
            };
            if (!x.id) {
              const sizes = x.sizes.split(",").map((s) => Number(s.trim()));
              if (
                sizes.some((s) => !s || s < 20 || s > 60) ||
                new Set(sizes).size !== sizes.length
              )
                throw Error("Danh sách size không hợp lệ hoặc bị trùng.");
              body.variants = sizes.map((size) => ({
                sku: x.code + "-" + size,
                size,
                color: x.color,
                weight_g: x.weight_g,
              }));
            }
            await api("/admin/products" + (x.id ? "/" + x.id : ""), {
              method: x.id ? "PATCH" : "POST",
              body,
            });
            q.reload();
          }}
        />
      )}
      {remove && (
        <Confirm
          title="Xóa hoặc ẩn sản phẩm"
          description="Sản phẩm có lịch sử hoặc đang được sử dụng sẽ được ẩn để bảo toàn dữ liệu."
          onClose={() => setRemove(null)}
          onConfirm={async () => {
            await api("/admin/products/" + remove.id, { method: "DELETE" });
            q.reload();
          }}
        />
      )}
      {category && (
        <Categories
          categories={cats.data || []}
          reload={cats.reload}
          onClose={() => setCategory(false)}
        />
      )}{" "}
      {sku && (
        <Editor
          title={"Thêm SKU cho " + sku.name}
          initial={{ sku: sku.code + "-", size: 42, color: "", weight_g: 1200 }}
          fields={[
            { key: "sku", label: "Mã SKU" },
            {
              key: "size",
              label: "Size EU",
              type: "number",
              min: 20,
              max: 60,
              step: 0.5,
            },
            { key: "color", label: "Phối màu" },
            {
              key: "weight_g",
              label: "Khối lượng (g)",
              type: "number",
              min: 1,
              max: 30000,
            },
          ]}
          onClose={() => setSku(null)}
          onSave={async (x) => {
            await api("/admin/products/" + sku.id + "/variants", {
              method: "POST",
              body: x,
            });
            q.reload();
          }}
        />
      )}
    </>
  );
}
function Categories({ categories, reload, onClose }) {
  const [edit, setEdit] = useState(null);
  return (
    <Dialog open onOpenChange={(v) => !v && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Danh mục sản phẩm</DialogTitle>
          <DialogDescription>
            Thêm danh mục hoặc sửa tên danh mục hiện có.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-2">
          {categories.map((c) => (
            <div className="flex justify-between border-b py-2" key={c.id}>
              <span>{c.name}</span>
              <Button size="sm" variant="ghost" onClick={() => setEdit(c)}>
                Sửa tên
              </Button>
            </div>
          ))}
        </div>
        <Button onClick={() => setEdit({ name: "", slug: "" })}>
          Thêm danh mục
        </Button>
        {edit && (
          <Editor
            title={edit.id ? "Sửa danh mục" : "Thêm danh mục"}
            initial={edit}
            fields={[
              { key: "name", label: "Tên danh mục" },
              ...(!edit.id ? [{ key: "slug", label: "Đường dẫn" }] : []),
            ]}
            onClose={() => setEdit(null)}
            onSave={async (x) => {
              await api("/admin/categories" + (x.id ? "/" + x.id : ""), {
                method: x.id ? "PATCH" : "POST",
                body: x.id ? { name: x.name } : x,
              });
              reload();
            }}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
export function AdminOrders() {
  const [params, setParams] = useSearchParams();
  const q = useQuery("/admin/orders?" + params.toString());
  const change = (k, v) =>
    setParams((p) => {
      v ? p.set(k, v) : p.delete(k);
      return p;
    });
  return (
    <>
      <Header
        title="Đơn hàng"
        description="Xác nhận, xuất kho và cập nhật kết quả giao hàng mô phỏng."
      />
      <div className="mb-5 flex flex-wrap items-end gap-3">
        <Input
          aria-label="Tìm đơn hàng"
          className="w-full bg-white sm:w-60"
          placeholder="Mã đơn hoặc tên khách…"
          value={params.get("q") || ""}
          onChange={(e) => change("q", e.target.value)}
        />
        <select
          aria-label="Trạng thái đơn"
          className="native-select"
          value={params.get("status") || ""}
          onChange={(e) => change("status", e.target.value)}
        >
          <option value="">Tất cả trạng thái</option>
          {["PENDING", "CONFIRMED", "DELIVERED", "CANCELLED"].map((s) => (
            <option key={s} value={s}>
              {statuses[s]}
            </option>
          ))}
        </select>
        <Field label="Từ ngày">
          <Input
            type="date"
            value={params.get("from") || ""}
            onChange={(e) => change("from", e.target.value)}
          />
        </Field>
        <Field label="Đến ngày">
          <Input
            type="date"
            value={params.get("to") || ""}
            onChange={(e) => change("to", e.target.value)}
          />
        </Field>
        <select
          aria-label="Sắp xếp đơn"
          className="native-select"
          value={params.get("sort") || "newest"}
          onChange={(e) => change("sort", e.target.value)}
        >
          <option value="newest">Mới nhất</option>
          <option value="ward">Theo phường/xã</option>
        </select>
      </div>
      <QueryState q={q}>
        {q.data?.length ? (
          <Table
            headers={[
              "Mã đơn / Thời gian",
              "Khách hàng",
              "Giao hàng",
              "Tổng tiền",
              "Trạng thái",
              "Thanh toán",
              "Chi tiết",
            ]}
          >
            {q.data.map((o) => (
              <tr key={o.id}>
                <td>
                  <Link className="font-semibold" to={"/admin/orders/" + o.id}>
                    {o.code}
                  </Link>
                  <p className="mt-1 text-neutral-400">
                    {dateTime(o.created_at)}
                  </p>
                </td>
                <td>
                  {o.customer_name}
                  <p className="mt-1 text-neutral-400">{o.recipient.phone}</p>
                </td>
                <td>
                  {o.recipient.ward}
                  <p className="mt-1 text-neutral-400">
                    {o.recipient.province}
                  </p>
                </td>
                <td className="whitespace-nowrap">{money(o.total)}</td>
                <td>
                  <Status value={o.status} />
                  {o.shipped_at && (
                    <p className="mt-1 text-sm text-neutral-400">Đã xuất kho</p>
                  )}
                </td>
                <td>
                  <Status value={o.payment_status} payment />
                </td>
                <td>
                  <Button size="icon" variant="ghost" asChild>
                    <Link
                      aria-label={"Xem đơn " + o.code}
                      to={"/admin/orders/" + o.id}
                    >
                      <Eye className="size-4" />
                    </Link>
                  </Button>
                </td>
              </tr>
            ))}
          </Table>
        ) : (
          q.data && <Empty title="Không có đơn hàng phù hợp" />
        )}
      </QueryState>
    </>
  );
}
export function AdminUsers() {
  const q = useQuery("/admin/users");
  const [editor, setEditor] = useState(null),
    [confirm, setConfirm] = useState(null);
  return (
    <>
      <Header
        title="Khách hàng"
        description="Tạo tài khoản, khóa truy cập và đặt lại mật khẩu."
      >
        <Button
          onClick={() =>
            setEditor({
              type: "create",
              data: { name: "", email: "", phone: "", password: "" },
            })
          }
        >
          <Plus />
          Thêm khách hàng
        </Button>
      </Header>
      <QueryState q={q}>
        {q.data && (
          <Table
            headers={[
              "Khách hàng",
              "Email",
              "Điện thoại",
              "Vai trò",
              "Trạng thái",
              "Thao tác",
            ]}
          >
            {q.data.map((u) => (
              <tr key={u.id}>
                <td className="font-medium">{u.name}</td>
                <td>{u.email}</td>
                <td>{u.phone || "—"}</td>
                <td>{u.role === "ADMIN" ? "Quản trị" : "Khách hàng"}</td>
                <td>
                  {u.locked
                    ? "Đã khóa"
                    : u.must_change_password
                      ? "Cần đổi mật khẩu"
                      : "Hoạt động"}
                </td>
                <td>
                  {u.role === "USER" && (
                    <div className="flex flex-wrap gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() =>
                          setEditor({
                            type: "reset",
                            data: { id: u.id, password: "" },
                          })
                        }
                      >
                        Đặt lại mật khẩu
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setConfirm(u)}
                      >
                        {u.locked ? "Mở khóa" : "Khóa"}
                      </Button>
                    </div>
                  )}
                </td>
              </tr>
            ))}
          </Table>
        )}
      </QueryState>
      {editor && (
        <Editor
          title={
            editor.type === "create" ? "Thêm khách hàng" : "Đặt lại mật khẩu"
          }
          description="Mật khẩu tạm tối thiểu 8 ký tự. Khách hàng phải đổi mật khẩu trong lần đăng nhập tiếp theo."
          initial={editor.data}
          fields={[
            ...(editor.type === "create"
              ? [
                  { key: "name", label: "Họ tên" },
                  { key: "email", label: "Email", type: "email" },
                  { key: "phone", label: "Điện thoại", required: false },
                ]
              : []),
            {
              key: "password",
              label: "Mật khẩu tạm",
              type: "password",
              minLength: 8,
              maxLength: 128,
            },
          ]}
          onClose={() => setEditor(null)}
          onSave={async (x) => {
            await api(
              "/admin/users" +
                (editor.type === "reset" ? "/" + x.id + "/reset-password" : ""),
              {
                method: "POST",
                body: editor.type === "reset" ? { password: x.password } : x,
              },
            );
            q.reload();
          }}
        />
      )}
      {confirm && (
        <Confirm
          title={confirm.locked ? "Mở khóa tài khoản" : "Khóa tài khoản"}
          description={
            "Tài khoản " +
            confirm.email +
            ". Khóa sẽ kết thúc các phiên đăng nhập hiện tại."
          }
          onClose={() => setConfirm(null)}
          onConfirm={async () => {
            await api("/admin/users/" + confirm.id, {
              method: "PATCH",
              body: { locked: !confirm.locked },
            });
            q.reload();
          }}
        />
      )}
    </>
  );
}
const toLocal = (v) => {
  const d = new Date(v);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 16);
};
export function AdminVouchers() {
  const q = useQuery("/admin/vouchers");
  const [edit, setEdit] = useState(null);
  return (
    <>
      <Header
        title="Voucher"
        description="Giới hạn thời gian, lượt dùng và điều kiện áp dụng."
      >
        <Button
          onClick={() =>
            setEdit({
              code: "",
              kind: "PERCENT",
              value: 10,
              min_order: 1000000,
              max_discount: 500000,
              max_uses: 100,
              starts_at: toLocal(new Date()),
              ends_at: toLocal(Date.now() + 30 * 86400000),
              active: true,
            })
          }
        >
          <Plus />
          Tạo voucher
        </Button>
      </Header>
      <QueryState q={q}>
        {q.data && (
          <Table
            headers={[
              "Mã voucher",
              "Giảm giá",
              "Đơn tối thiểu",
              "Lượt dùng",
              "Hiệu lực",
              "Trạng thái",
              "Sửa",
            ]}
          >
            {q.data.map((v) => (
              <tr key={v.id}>
                <td className="font-semibold">{v.code}</td>
                <td>
                  {v.kind === "PERCENT" ? v.value + "%" : money(v.value)}
                  {v.max_discount && (
                    <p className="mt-1 text-neutral-400">
                      Tối đa {money(v.max_discount)}
                    </p>
                  )}
                </td>
                <td>{money(v.min_order)}</td>
                <td>
                  {v.used_count} / {v.max_uses}
                </td>
                <td>
                  {dateTime(v.starts_at)}
                  <p className="mt-1 text-neutral-400">
                    đến {dateTime(v.ends_at)}
                  </p>
                </td>
                <td>{v.active ? "Bật" : "Tắt"}</td>
                <td>
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={"Sửa " + v.code}
                    onClick={() =>
                      setEdit({
                        ...v,
                        starts_at: toLocal(v.starts_at),
                        ends_at: toLocal(v.ends_at),
                        max_discount: v.max_discount || "",
                      })
                    }
                  >
                    <Pencil className="size-4" />
                  </Button>
                </td>
              </tr>
            ))}
          </Table>
        )}
      </QueryState>
      {edit && (
        <Editor
          title={edit.id ? "Sửa voucher" : "Tạo voucher"}
          initial={edit}
          fields={[
            { key: "code", label: "Mã voucher" },
            {
              key: "kind",
              label: "Hình thức giảm",
              type: "select",
              options: [
                ["PERCENT", "Phần trăm"],
                ["FIXED", "Số tiền cố định"],
              ],
            },
            { key: "value", label: "Giá trị giảm", type: "number", min: 1 },
            {
              key: "min_order",
              label: "Giá trị đơn hàng tối thiểu",
              type: "number",
              min: 0,
            },
            {
              key: "max_discount",
              label: "Giảm tối đa (đ)",
              type: "number",
              min: 1,
              required: false,
              hint: "Để trống nếu không giới hạn.",
            },
            {
              key: "max_uses",
              label: "Tổng lượt dùng",
              type: "number",
              min: 1,
            },
            { key: "starts_at", label: "Bắt đầu", type: "datetime-local" },
            { key: "ends_at", label: "Kết thúc", type: "datetime-local" },
            { key: "active", label: "Cho phép sử dụng", type: "checkbox" },
          ]}
          onClose={() => setEdit(null)}
          onSave={async (x) => {
            const body = {
              code: x.code,
              kind: x.kind,
              value: x.value,
              min_order: x.min_order,
              max_discount: x.max_discount || null,
              max_uses: x.max_uses,
              starts_at: new Date(x.starts_at).toISOString(),
              ends_at: new Date(x.ends_at).toISOString(),
              active: x.active,
            };
            await api("/admin/vouchers" + (x.id ? "/" + x.id : ""), {
              method: x.id ? "PATCH" : "POST",
              body,
            });
            q.reload();
          }}
        />
      )}
    </>
  );
}
export function AdminShipping() {
  const q = useQuery("/admin/shipping-rates");
  const [edit, setEdit] = useState(null);
  return (
    <>
      <Header
        title="Phí vận chuyển"
        description="Biểu phí mô phỏng, không phải giá cước của hãng vận chuyển."
      >
        <Button
          onClick={() =>
            setEdit({
              zone: "",
              name: "",
              provinces: "",
              base_weight_g: 2000,
              base_fee: 30000,
              extra_kg_fee: 5000,
              cod_fee: 0,
            })
          }
        >
          <Plus />
          Thêm khu vực
        </Button>
      </Header>
      <div className="panel mb-6 p-5 text-sm leading-7 text-neutral-500">
        Phí ship = phí cơ bản + số kg vượt mức (làm tròn lên) × phí mỗi kg thêm
        + phí COD nếu chọn COD. Khu vực OTHER áp dụng khi tỉnh/thành không khớp
        khu vực riêng. Đơn cũ giữ nguyên phí đã lưu.
      </div>
      <QueryState q={q}>
        {q.data && (
          <Table
            headers={[
              "Khu vực",
              "Tỉnh/thành áp dụng",
              "Mức cơ bản",
              "Phí cơ bản",
              "Mỗi kg thêm",
              "Phí COD",
              "Sửa",
            ]}
          >
            {q.data.map((r) => (
              <tr key={r.id}>
                <td className="font-medium">
                  {r.name}
                  <p className="mt-1 text-neutral-400">{r.zone}</p>
                </td>
                <td>{r.provinces.join(", ") || "Các địa chỉ còn lại"}</td>
                <td>{r.base_weight_g / 1000} kg</td>
                <td>{money(r.base_fee)}</td>
                <td>{money(r.extra_kg_fee)}</td>
                <td>{money(r.cod_fee)}</td>
                <td>
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={"Sửa phí " + r.name}
                    onClick={() =>
                      setEdit({ ...r, provinces: r.provinces.join(", ") })
                    }
                  >
                    <Pencil className="size-4" />
                  </Button>
                </td>
              </tr>
            ))}
          </Table>
        )}
      </QueryState>
      {edit && (
        <Editor
          title="Cấu hình phí vận chuyển"
          initial={edit}
          fields={[
            { key: "zone", label: "Mã khu vực", disabled: !!edit.id },
            { key: "name", label: "Tên khu vực" },
            {
              key: "provinces",
              label: "Tên tỉnh/thành",
              type: "textarea",
              required: false,
              hint: "Phân cách bằng dấu phẩy. Khớp tên khách nhập tại bước đặt hàng.",
            },
            {
              key: "base_weight_g",
              label: "Khối lượng cơ bản (g)",
              type: "number",
              min: 1,
            },
            {
              key: "base_fee",
              label: "Phí cơ bản (đ)",
              type: "number",
              min: 0,
            },
            {
              key: "extra_kg_fee",
              label: "Phí mỗi kg thêm (đ)",
              type: "number",
              min: 0,
            },
            {
              key: "cod_fee",
              label: "Phí thu hộ COD (đ)",
              type: "number",
              min: 0,
            },
          ]}
          onClose={() => setEdit(null)}
          onSave={async (x) => {
            const body = {
              zone: x.zone,
              name: x.name,
              provinces: x.provinces
                .split(",")
                .map((s) => s.trim())
                .filter(Boolean),
              base_weight_g: x.base_weight_g,
              base_fee: x.base_fee,
              extra_kg_fee: x.extra_kg_fee,
              cod_fee: x.cod_fee,
            };
            await api("/admin/shipping-rates" + (x.id ? "/" + x.id : ""), {
              method: x.id ? "PATCH" : "POST",
              body,
            });
            q.reload();
          }}
        />
      )}
    </>
  );
}
export function AdminInventory() {
  const [at, setAt] = useState(""),
    [mode, setMode] = useState("stock"),
    [search, setSearch] = useState(""),
    [edit, setEdit] = useState(null);
  const q = useQuery(
      "/admin/inventory" +
        (at ? "?at=" + encodeURIComponent(new Date(at).toISOString()) : ""),
    ),
    history = useQuery("/admin/inventory/movements");
  const rows = q.data?.filter((v) =>
    (v.name + v.sku + v.color).toLowerCase().includes(search.toLowerCase()),
  );
  return (
    <>
      <Header
        title="Tồn kho"
        description="Tồn thực tế, lượng giữ và lịch sử biến động theo SKU."
      >
        <Button
          variant="outline"
          onClick={() => exportCSV("ton-kho", rows || [])}
        >
          <Download />
          Xuất CSV
        </Button>
      </Header>
      <div className="mb-6 flex flex-wrap items-end gap-4">
        <Button
          variant={mode === "stock" ? "default" : "outline"}
          onClick={() => setMode("stock")}
        >
          Số lượng tồn
        </Button>
        <Button
          variant={mode === "history" ? "default" : "outline"}
          onClick={() => setMode("history")}
        >
          Lịch sử nhập xuất
        </Button>
        <Input
          className="w-full bg-white sm:w-60"
          aria-label="Tìm SKU"
          placeholder="Tìm tên, mã SKU, màu…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <Field label="Tồn tại thời điểm">
          <Input
            type="datetime-local"
            value={at}
            onChange={(e) => setAt(e.target.value)}
          />
        </Field>
      </div>
      {mode === "stock" ? (
        <QueryState q={q}>
          {rows && (
            <Table
              headers={[
                "Sản phẩm / SKU",
                "Size / Màu",
                "Tồn thực tế",
                "Đang giữ",
                "Khả dụng",
                "Ngưỡng",
                "Cấu hình",
              ]}
            >
              {rows.map((v) => (
                <tr key={v.id}>
                  <td>
                    <p className="font-medium">{v.name}</p>
                    <p className="mt-1 text-neutral-400">{v.sku}</p>
                  </td>
                  <td>
                    EU {v.size}
                    <p className="mt-1 text-neutral-400">{v.color}</p>
                  </td>
                  <td>{at ? v.stock_at : v.stock}</td>
                  <td>{at ? "—" : v.reserved}</td>
                  <td>
                    <span
                      className={
                        !at && v.stock - v.reserved <= v.low_stock
                          ? "font-semibold text-orange-700"
                          : ""
                      }
                    >
                      {at ? "—" : v.stock - v.reserved}
                    </span>
                  </td>
                  <td>{v.low_stock}</td>
                  <td>
                    <Button
                      size="icon"
                      variant="ghost"
                      aria-label={"Cấu hình " + v.sku}
                      onClick={() => setEdit(v)}
                    >
                      <Settings2 className="size-4" />
                    </Button>
                  </td>
                </tr>
              ))}
            </Table>
          )}
        </QueryState>
      ) : (
        <QueryState q={history}>
          {history.data && (
            <Table
              headers={[
                "Thời gian",
                "SKU",
                "Nghiệp vụ",
                "Số lượng",
                "Người thực hiện",
                "Ghi chú",
              ]}
            >
              {history.data
                .filter((m) =>
                  (m.name + m.sku + m.color)
                    .toLowerCase()
                    .includes(search.toLowerCase()),
                )
                .map((m) => (
                  <tr key={m.id}>
                    <td>{dateTime(m.created_at)}</td>
                    <td>{m.sku}</td>
                    <td>
                      {
                        {
                          OPENING: "Tồn đầu kỳ",
                          RECEIPT: "Nhập kho",
                          SALE: "Xuất bán",
                          RETURN: "Nhận hàng trả",
                        }[m.kind]
                      }
                    </td>
                    <td
                      className={
                        m.quantity > 0 ? "text-green-700" : "text-red-700"
                      }
                    >
                      {m.quantity > 0 ? "+" : ""}
                      {m.quantity}
                    </td>
                    <td>{m.actor_name || "Hệ thống"}</td>
                    <td>{m.note || "—"}</td>
                  </tr>
                ))}
            </Table>
          )}
        </QueryState>
      )}
      {edit && (
        <Editor
          title={"Cấu hình " + edit.sku}
          initial={edit}
          fields={[
            {
              key: "low_stock",
              label: "Ngưỡng cảnh báo tồn khả dụng",
              type: "number",
              min: 0,
            },
            {
              key: "weight_g",
              label: "Khối lượng đóng gói (g)",
              type: "number",
              min: 1,
              max: 30000,
            },
          ]}
          onClose={() => setEdit(null)}
          onSave={async (x) => {
            await api("/admin/variants/" + x.id, {
              method: "PATCH",
              body: { low_stock: x.low_stock, weight_g: x.weight_g },
            });
            q.reload();
          }}
        />
      )}
    </>
  );
}
export function AdminReceipts() {
  const q = useQuery("/admin/inventory/receipts"),
    stock = useQuery("/admin/inventory");
  const [edit, setEdit] = useState(null),
    [confirm, setConfirm] = useState(null),
    [search, setSearch] = useState("");
  return (
    <>
      <Header
        title="Nhập hàng"
        description="Lập phiếu nhiều SKU, hoàn thành để tăng tồn và cập nhật giá vốn bình quân."
      >
        <Button
          onClick={() =>
            setEdit({
              note: "",
              items: [
                {
                  variant_id: stock.data?.[0]?.id || "",
                  quantity: 1,
                  unit_cost: 1000000,
                },
              ],
            })
          }
        >
          <Plus />
          Tạo phiếu nhập
        </Button>
      </Header>
      <Input
        aria-label="Tìm phiếu nhập"
        placeholder="Tìm mã phiếu hoặc ghi chú…"
        className="mb-5 max-w-sm bg-white"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
      />
      <QueryState q={q}>
        {q.data?.length ? (
          <Table
            headers={[
              "Mã phiếu",
              "Ngày tạo",
              "Số dòng / Tổng tiền",
              "Trạng thái",
              "Thao tác",
            ]}
          >
            {q.data
              .filter((r) =>
                (r.code + r.note).toLowerCase().includes(search.toLowerCase()),
              )
              .map((r) => (
                <tr key={r.id}>
                  <td className="font-medium">
                    {r.code}
                    <p className="mt-1 font-normal text-neutral-400">
                      {r.note}
                    </p>
                  </td>
                  <td>{dateTime(r.created_at)}</td>
                  <td>
                    {r.items.length} dòng
                    <p className="mt-1 text-neutral-400">
                      {money(
                        r.items.reduce(
                          (s, x) => s + x.quantity * x.unit_cost,
                          0,
                        ),
                      )}
                    </p>
                  </td>
                  <td>
                    <Status value={r.status} />
                  </td>
                  <td>
                    <div className="flex gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setEdit(r)}
                      >
                        {r.status === "DRAFT" ? "Sửa phiếu" : "Xem chi tiết"}
                      </Button>
                      {r.status === "DRAFT" && (
                        <Button size="sm" onClick={() => setConfirm(r)}>
                          <FileCheck2 className="size-4" />
                          Hoàn thành
                        </Button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
          </Table>
        ) : (
          q.data && (
            <Empty
              title="Chưa có phiếu nhập"
              description="Tạo phiếu để nhập thêm hàng vào kho."
            />
          )
        )}
      </QueryState>
      {edit && (
        <ReceiptEditor
          initial={edit}
          variants={stock.data || []}
          onClose={() => setEdit(null)}
          onSave={async (x) => {
            await api(
              "/admin/inventory/receipts" + (edit.id ? "/" + edit.id : ""),
              {
                method: edit.id ? "PUT" : "POST",
                body: {
                  note: x.note,
                  items: x.items.map((i) => ({
                    variant_id: i.variant_id,
                    quantity: Number(i.quantity),
                    unit_cost: Number(i.unit_cost),
                  })),
                },
              },
            );
            q.reload();
            stock.reload();
          }}
        />
      )}
      {confirm && (
        <Confirm
          title="Hoàn thành phiếu nhập"
          description="Hệ thống tăng tồn kho và tính lại giá vốn bình quân. Phiếu đã hoàn thành không thể sửa."
          onClose={() => setConfirm(null)}
          onConfirm={async () => {
            await api("/admin/inventory/receipts/" + confirm.id + "/complete", {
              method: "POST",
            });
            q.reload();
            stock.reload();
          }}
        />
      )}
    </>
  );
}
function ReceiptEditor({ initial, variants, onSave, onClose }) {
  const [data, setData] = useState(initial),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [search, setSearch] = useState("");
  const readOnly = data.status === "COMPLETED";
  function update(i, k, v) {
    setData((x) => ({
      ...x,
      items: x.items.map((item, n) => (n === i ? { ...item, [k]: v } : item)),
    }));
  }
  return (
    <Dialog open onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>{data.code || "Tạo phiếu nhập"}</DialogTitle>
          <DialogDescription>
            {readOnly
              ? "Phiếu đã hoàn thành, chỉ xem thông tin."
              : "Nhập số lượng và giá vốn cho mỗi SKU. Một SKU chỉ xuất hiện một lần."}
          </DialogDescription>
        </DialogHeader>
        <form
          className="form-grid"
          onSubmit={async (e) => {
            e.preventDefault();
            setBusy(true);
            setError("");
            try {
              await onSave(data);
              toast.success("Đã lưu phiếu nhập.");
              onClose();
            } catch (e) {
              setError(e.message);
            } finally {
              setBusy(false);
            }
          }}
        >
          <Field label="Tìm SKU trong danh sách">
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Nhập mã hoặc tên giày…"
            />
          </Field>
          <Field label="Ghi chú">
            <Textarea
              disabled={readOnly}
              value={data.note}
              onChange={(e) => setData({ ...data, note: e.target.value })}
            />
          </Field>
          <div className="space-y-4">
            {data.items.map((item, i) => (
              <div
                key={i}
                className="grid items-end gap-3 rounded border p-4 sm:grid-cols-[2fr_1fr_1.2fr_auto]"
              >
                <Field label="SKU">
                  <select
                    disabled={readOnly}
                    className="native-select w-full"
                    required
                    value={item.variant_id}
                    onChange={(e) => update(i, "variant_id", e.target.value)}
                  >
                    {variants
                      .filter(
                        (v) =>
                          v.id === item.variant_id ||
                          (v.sku + v.name)
                            .toLowerCase()
                            .includes(search.toLowerCase()),
                      )
                      .map((v) => (
                        <option key={v.id} value={v.id}>
                          {v.sku} · EU {v.size}
                        </option>
                      ))}
                  </select>
                </Field>
                <Field label="Số lượng">
                  <Input
                    type="number"
                    required
                    min={1}
                    max={100000}
                    disabled={readOnly}
                    value={item.quantity}
                    onChange={(e) => update(i, "quantity", e.target.value)}
                  />
                </Field>
                <Field label="Giá nhập (đ)">
                  <Input
                    type="number"
                    required
                    min={1}
                    max={100000000}
                    disabled={readOnly}
                    value={item.unit_cost}
                    onChange={(e) => update(i, "unit_cost", e.target.value)}
                  />
                </Field>
                {!readOnly && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label={"Xóa dòng " + (i + 1)}
                    disabled={data.items.length <= 1}
                    onClick={() =>
                      setData((x) => ({
                        ...x,
                        items: x.items.filter((_, n) => n !== i),
                      }))
                    }
                  >
                    <Trash2 className="size-4" />
                  </Button>
                )}
              </div>
            ))}
          </div>
          {!readOnly && (
            <Button
              type="button"
              variant="outline"
              onClick={() =>
                setData((x) => ({
                  ...x,
                  items: [
                    ...x.items,
                    {
                      variant_id:
                        variants.find(
                          (v) => !x.items.some((i) => i.variant_id === v.id),
                        )?.id || "",
                      quantity: 1,
                      unit_cost: 1000000,
                    },
                  ],
                }))
              }
            >
              <Plus />
              Thêm dòng sản phẩm
            </Button>
          )}
          <p className="text-right font-semibold">
            Tổng giá trị:{" "}
            {money(
              data.items.reduce(
                (s, i) => s + Number(i.quantity) * Number(i.unit_cost),
                0,
              ),
            )}
          </p>
          {error && (
            <p role="alert" className="text-red-700">
              {error}
            </p>
          )}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              Đóng
            </Button>
            {!readOnly && (
              <Button disabled={busy}>
                {busy ? "Đang lưu…" : "Lưu bản nháp"}
              </Button>
            )}
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
export function AdminReports() {
  const [filters, setFilters] = useState({ from: "", to: "", group: "day" });
  const params = new URLSearchParams(
    Object.entries(filters).filter(([, v]) => v),
  );
  const q = useQuery("/admin/reports?" + params.toString()),
    d = q.data;
  return (
    <>
      <Header
        title="Thống kê và báo cáo"
        description="Doanh thu theo đơn đã giao thành công và đã thanh toán."
      >
        <Button
          variant="outline"
          disabled={!d}
          onClick={() => exportCSV("bao-cao-doanh-thu", d.series)}
        >
          <Download />
          Xuất doanh thu CSV
        </Button>
      </Header>
      <div className="mb-7 flex flex-wrap items-end gap-4">
        <Field label="Từ ngày">
          <Input
            className="bg-white"
            type="date"
            value={filters.from}
            onChange={(e) => setFilters({ ...filters, from: e.target.value })}
          />
        </Field>
        <Field label="Đến ngày">
          <Input
            className="bg-white"
            type="date"
            value={filters.to}
            onChange={(e) => setFilters({ ...filters, to: e.target.value })}
          />
        </Field>
        <Field label="Thống kê theo">
          <select
            className="native-select"
            value={filters.group}
            onChange={(e) => setFilters({ ...filters, group: e.target.value })}
          >
            <option value="day">Ngày</option>
            <option value="month">Tháng</option>
            <option value="year">Năm</option>
          </select>
        </Field>
      </div>
      <QueryState q={q}>
        {d && (
          <>
            <div className="mb-6 grid gap-4 sm:grid-cols-3">
              {[
                ["Doanh thu tiền hàng", d.summary.revenue],
                ["Phí ship đã thu", d.summary.shipping_collected],
                ["Tổng tiền đã thu", d.summary.collected],
              ].map(([label, value]) => (
                <div className="stat-card" key={label}>
                  <p className="mb-4 text-sm text-neutral-500">{label}</p>
                  <p className="text-3xl font-semibold tracking-tight">
                    {money(value)}
                  </p>
                </div>
              ))}
            </div>
            <p className="mb-6 text-sm leading-6 text-neutral-500">
              {d.definitions.revenue}
            </p>
            <div className="panel mb-8 p-6">
              <RevenueChart data={d.series} />
            </div>
            <h2 className="mb-4 text-xl font-semibold">Sản phẩm bán chạy</h2>
            <p className="mb-4 text-sm text-neutral-500">
              {d.definitions.bestsellers}
            </p>
            <Table headers={["Sản phẩm", "Số lượng", "Doanh số gộp"]}>
              {d.bestsellers.length ? (
                d.bestsellers.map((p) => (
                  <tr key={p.id}>
                    <td>{p.name}</td>
                    <td>{p.quantity}</td>
                    <td>{money(p.gross_sales)}</td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={3}>Chưa có dữ liệu.</td>
                </tr>
              )}
            </Table>
            <div className="mb-4 mt-8 flex items-center justify-between">
              <h2 className="text-xl font-semibold">Báo cáo nhập xuất</h2>
              <Button
                variant="outline"
                onClick={() => exportCSV("bao-cao-nhap-xuat", d.movements)}
              >
                <Download />
                Xuất CSV
              </Button>
            </div>
            <Table
              headers={[
                "SKU / Sản phẩm",
                "Size",
                "Tổng nhập",
                "Tổng xuất bán",
                "Hàng trả về",
              ]}
            >
              {d.movements.map((v) => (
                <tr key={v.sku}>
                  <td>
                    {v.sku}
                    <p className="mt-1 text-neutral-400">{v.name}</p>
                  </td>
                  <td>{v.size}</td>
                  <td>{v.received}</td>
                  <td>{v.shipped}</td>
                  <td>{v.returned}</td>
                </tr>
              ))}
            </Table>
            <h2 className="mb-4 mt-8 text-xl font-semibold">
              Sản phẩm tồn nhiều nhất
            </h2>
            <Table
              headers={["Sản phẩm", "Tồn thực tế", "Đang giữ", "Khả dụng"]}
            >
              {d.stock.map((p) => (
                <tr key={p.id}>
                  <td>{p.name}</td>
                  <td>{p.stock}</td>
                  <td>{p.reserved}</td>
                  <td>{p.stock - p.reserved}</td>
                </tr>
              ))}
            </Table>
          </>
        )}
      </QueryState>
    </>
  );
}
