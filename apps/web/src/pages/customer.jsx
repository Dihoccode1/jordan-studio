import { useEffect, useState, useRef } from "react";
import { Link, useNavigate, useLocation, useParams } from "react-router-dom";
import {
  Trash2,
  Minus,
  Plus,
  Check,
  LockKeyhole,
  Clock,
  ShoppingBag,
  ChevronLeft,
} from "lucide-react";
import { toast } from "sonner";
import { QRCodeSVG } from "qrcode.react";
import { api, imageUrl } from "@/lib/api";
import { useApp, useQuery } from "@/lib/state";
import { money, dateTime, statuses, cn } from "@/lib/utils";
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
import { Field, Loading, ErrorState, Empty, Status } from "@/components/common";
export function AuthPage({ admin = false }) {
  const [register, setRegister] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const { setUser } = useApp(),
    navigate = useNavigate(),
    location = useLocation();
  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError("");
    const body = Object.fromEntries(new FormData(e.currentTarget));
    try {
      const u = await api("/auth/" + (register ? "register" : "login"), {
        method: "POST",
        body,
      });
      if (admin && u.role !== "ADMIN") {
        await api("/auth/logout", { method: "POST" });
        throw Error("Tài khoản này không có quyền quản trị.");
      }
      setUser(u);
      navigate(
        u.must_change_password
          ? "/account"
          : admin
            ? "/admin"
            : location.state?.from || "/",
      );
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div
      className={cn(
        "grid min-h-[680px] lg:grid-cols-2",
        admin && "min-h-screen",
      )}
    >
      <div className="auth-art">
        <div className="absolute left-10 top-10 z-10">
          <p className="eyebrow">Jordan Studio</p>
          <h2 className="display mt-6 text-5xl">
            YOUR NEXT
            <br />
            CHAPTER.
          </h2>
        </div>
        <img src="/assets/chicago.png" alt="Air Jordan 1 Chicago" />
        <span className="absolute bottom-10 left-10 text-sm text-neutral-500">
          For the love of the game.
        </span>
      </div>
      <div className="flex items-center justify-center p-7 py-16">
        <div className="w-full max-w-sm">
          <Link to="/" className="mb-8 inline-block text-sm text-neutral-500">
            Về cửa hàng
          </Link>
          <p className="eyebrow mb-4 text-neutral-500">
            {admin ? "Studio management" : "Welcome to the club"}
          </p>
          <h1 className="mb-3 text-3xl font-semibold tracking-tight">
            {admin
              ? "Đăng nhập quản trị"
              : register
                ? "Tạo tài khoản"
                : "Chào mừng trở lại."}
          </h1>
          <p className="mb-8 text-neutral-500">
            {register
              ? "Bắt đầu hành trình cùng đôi Jordan của bạn."
              : "Đăng nhập bằng email để tiếp tục."}
          </p>
          <form className="form-grid" onSubmit={submit}>
            {register && (
              <>
                <Field label="Họ tên">
                  <Input
                    name="name"
                    autoComplete="name"
                    minLength={2}
                    maxLength={100}
                    required
                  />
                </Field>
                <Field label="Số điện thoại">
                  <Input
                    name="phone"
                    autoComplete="tel"
                    type="tel"
                    pattern="0[0-9]{9}"
                    placeholder="09xxxxxxxx"
                    required
                  />
                </Field>
              </>
            )}
            <Field label="Email">
              <Input name="email" type="email" autoComplete="email" required />
            </Field>
            <Field label="Mật khẩu">
              <Input
                name="password"
                type="password"
                minLength={8}
                maxLength={128}
                autoComplete={register ? "new-password" : "current-password"}
                required
              />
            </Field>
            {error && (
              <p className="text-sm text-red-700" role="alert">
                {error}
              </p>
            )}
            <Button disabled={busy} className="h-12">
              {busy ? "Đang xử lý…" : register ? "Đăng ký" : "Đăng nhập"}
            </Button>
          </form>
          {!admin && (
            <p className="mt-6 text-center text-sm text-neutral-500">
              {register ? "Đã có tài khoản?" : "Bạn chưa có tài khoản?"}{" "}
              <button
                className="font-semibold text-black underline underline-offset-4"
                onClick={() => {
                  setRegister(!register);
                  setError("");
                }}
              >
                {register ? "Đăng nhập" : "Đăng ký ngay"}
              </button>
            </p>
          )}
          <p className="mt-8 text-sm leading-6 text-neutral-400">
            Quên mật khẩu? Liên hệ Admin cửa hàng để được đặt lại mật khẩu.
          </p>
        </div>
      </div>
    </div>
  );
}
export function Cart() {
  const { cart, setCart } = useApp();
  const [busy, setBusy] = useState(false);
  async function update(item, quantity) {
    setBusy(true);
    try {
      setCart(
        await api("/cart/" + item.variant_id, {
          method: quantity ? "PUT" : "DELETE",
          ...(quantity ? { body: { quantity } } : {}),
        }),
      );
    } catch (e) {
      toast.error(e.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="page-width py-12">
      <p className="eyebrow mb-3 text-neutral-500">Your selection</p>
      <h1 className="section-title mb-10">Giỏ hàng của bạn</h1>
      {!cart.length ? (
        <Empty
          title="Giỏ hàng đang trống"
          description="Tìm đôi Jordan phù hợp và chọn size để bắt đầu."
        >
          <Button asChild>
            <Link to="/shop">Khám phá bộ sưu tập</Link>
          </Button>
        </Empty>
      ) : (
        <div className="grid items-start gap-12 lg:grid-cols-[1.6fr_1fr]">
          <div className="divide-y border-y">
            {cart.map((item) => (
              <div key={item.variant_id} className="flex gap-5 py-6">
                <Link
                  to={"/product/" + item.slug}
                  className="h-32 w-28 shrink-0 bg-neutral-100 sm:w-36"
                >
                  <img
                    src={imageUrl(item.images[0])}
                    alt={item.name}
                    className="size-full object-contain mix-blend-multiply"
                  />
                </Link>
                <div className="flex-1">
                  <Link className="font-semibold" to={"/product/" + item.slug}>
                    {item.name}
                  </Link>
                  <p className="mt-2 text-sm text-neutral-500">{item.color}</p>
                  <p className="mt-1 text-sm text-neutral-500">
                    Size EU {item.size}
                  </p>
                  {(!item.active || item.quantity > item.available) && (
                    <p className="mt-2 text-sm text-red-700">
                      {!item.active
                        ? "Sản phẩm đã ngừng bán."
                        : `Chỉ còn ${item.available} đôi khả dụng.`}
                    </p>
                  )}
                  <div className="mt-4 flex items-center gap-2">
                    <Button
                      variant="outline"
                      size="icon"
                      disabled={busy || item.quantity <= 1}
                      aria-label={"Giảm số lượng " + item.name}
                      onClick={() => update(item, item.quantity - 1)}
                    >
                      <Minus className="size-3" />
                    </Button>
                    <span className="px-3">{item.quantity}</span>
                    <Button
                      variant="outline"
                      size="icon"
                      disabled={
                        busy || item.quantity >= Math.min(99, item.available)
                      }
                      aria-label={"Tăng số lượng " + item.name}
                      onClick={() => update(item, item.quantity + 1)}
                    >
                      <Plus className="size-3" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      disabled={busy}
                      aria-label={"Xóa " + item.name}
                      onClick={() => update(item, 0)}
                    >
                      <Trash2 className="size-4" />
                    </Button>
                  </div>
                </div>
                <p className="text-sm font-semibold">
                  {money(item.unit_price * item.quantity)}
                </p>
              </div>
            ))}
          </div>
          <div className="bg-neutral-50 p-7">
            <h2 className="mb-7 text-xl font-semibold">Tóm tắt giỏ hàng</h2>
            <div className="flex justify-between py-3">
              <span>Tạm tính</span>
              <span>
                {money(cart.reduce((s, x) => s + x.unit_price * x.quantity, 0))}
              </span>
            </div>
            <p className="mb-6 text-sm leading-6 text-neutral-500">
              Phí vận chuyển và voucher được tính tại bước đặt hàng. Sản phẩm
              được giữ sau khi tạo đơn thành công.
            </p>
            <Button asChild className="h-12 w-full">
              <Link to="/checkout">Tiến hành đặt hàng</Link>
            </Button>
            <Link
              className="mt-5 block text-center text-sm underline underline-offset-4"
              to="/shop"
            >
              Tiếp tục mua sắm
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
const blankRecipient = {
  name: "",
  phone: "",
  province: "",
  ward: "",
  address: "",
};
export function Checkout() {
  const { user, cart, refreshCart } = useApp(),
    navigate = useNavigate();
  const [input, setInput] = useState({
      recipient: {
        ...blankRecipient,
        ...user.address,
        name: user.name,
        phone: user.phone,
      },
      payment_method: "COD",
      voucher_code: "",
      note: "",
    }),
    [quote, setQuote] = useState(null),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const requestKey = useRef(crypto.randomUUID());
  function change(key, value) {
    setInput((x) => ({ ...x, [key]: value }));
    setQuote(null);
    setError("");
  }
  async function calculate(e) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      setQuote(await api("/orders/quote", { method: "POST", body: input }));
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  async function place() {
    setBusy(true);
    setError("");
    try {
      const order = await api("/orders", {
        method: "POST",
        body: {
          ...input,
          request_key: requestKey.current,
          expected_total: quote.total,
        },
      });
      await refreshCart();
      navigate("/orders/" + order.id);
    } catch (e) {
      setError(e.message);
      if (e.code === "PRICE_CHANGED" || e.code === "OUT_OF_STOCK")
        setQuote(null);
    } finally {
      setBusy(false);
    }
  }
  if (!cart.length)
    return (
      <div className="page-width">
        <Empty title="Giỏ hàng đang trống">
          <Button asChild>
            <Link to="/shop">Chọn sản phẩm</Link>
          </Button>
        </Empty>
      </div>
    );
  return (
    <div className="page-width py-12">
      <div className="mb-10 flex gap-6">
        <div className="step">
          <span>
            <Check className="size-3" />
          </span>
          Giỏ hàng
        </div>
        <div className="step active">
          <span>2</span>Đặt hàng
        </div>
        <div className="step text-neutral-400">
          <span>3</span>Thanh toán
        </div>
      </div>
      <h1 className="section-title mb-9">Hoàn tất lựa chọn của bạn.</h1>
      <div className="grid items-start gap-12 lg:grid-cols-[1.3fr_1fr]">
        <form id="checkout" onSubmit={calculate} className="form-grid">
          <h2 className="text-xl font-semibold">Thông tin người nhận</h2>
          <div className="grid gap-5 sm:grid-cols-2">
            <Field label="Họ tên người nhận">
              <Input
                required
                minLength={2}
                maxLength={100}
                value={input.recipient.name}
                autoComplete="name"
                onChange={(e) =>
                  change("recipient", {
                    ...input.recipient,
                    name: e.target.value,
                  })
                }
              />
            </Field>
            <Field label="Số điện thoại">
              <Input
                required
                type="tel"
                pattern="0[0-9]{9}"
                autoComplete="tel"
                value={input.recipient.phone}
                onChange={(e) =>
                  change("recipient", {
                    ...input.recipient,
                    phone: e.target.value,
                  })
                }
              />
            </Field>
          </div>
          <div className="grid gap-5 sm:grid-cols-2">
            <Field label="Tỉnh hoặc thành phố">
              <Input
                list="provinces"
                required
                minLength={2}
                maxLength={100}
                value={input.recipient.province}
                onChange={(e) =>
                  change("recipient", {
                    ...input.recipient,
                    province: e.target.value,
                  })
                }
              />
              <datalist id="provinces">
                <option value="TP. Hồ Chí Minh" />
                <option value="Hà Nội" />
                <option value="Đà Nẵng" />
                <option value="Cần Thơ" />
                <option value="Hải Phòng" />
              </datalist>
            </Field>
            <Field label="Phường hoặc xã">
              <Input
                required
                minLength={2}
                maxLength={100}
                value={input.recipient.ward}
                onChange={(e) =>
                  change("recipient", {
                    ...input.recipient,
                    ward: e.target.value,
                  })
                }
              />
            </Field>
          </div>
          <Field label="Địa chỉ cụ thể">
            <Input
              required
              minLength={5}
              maxLength={300}
              autoComplete="street-address"
              placeholder="Số nhà, tên đường…"
              value={input.recipient.address}
              onChange={(e) =>
                change("recipient", {
                  ...input.recipient,
                  address: e.target.value,
                })
              }
            />
          </Field>
          <Field label="Ghi chú giao hàng">
            <Textarea
              maxLength={500}
              value={input.note}
              onChange={(e) => change("note", e.target.value)}
              placeholder="Thông tin thêm cho đơn hàng (không bắt buộc)"
            />
          </Field>
          <h2 className="mt-6 text-xl font-semibold">Phương thức thanh toán</h2>
          <div className="space-y-3">
            {["COD", "BANK", "GATEWAY"].map((m) => (
              <label
                key={m}
                className={cn(
                  "flex cursor-pointer items-center gap-4 rounded-md border p-4",
                  input.payment_method === m && "border-black",
                )}
              >
                <input
                  type="radio"
                  name="payment"
                  value={m}
                  checked={input.payment_method === m}
                  onChange={() => change("payment_method", m)}
                />
                <span>
                  <span className="block font-medium">{statuses[m]}</span>
                  <span className="mt-1 block text-sm text-neutral-500">
                    {m === "COD"
                      ? "Thu tiền khi giao thành công."
                      : "Đơn giữ hàng trong 15 phút để hoàn tất thanh toán mô phỏng."}
                  </span>
                </span>
              </label>
            ))}
          </div>
          <Field label="Mã voucher">
            <Input
              maxLength={40}
              value={input.voucher_code}
              onChange={(e) =>
                change("voucher_code", e.target.value.toUpperCase())
              }
              placeholder="Ví dụ: WELCOME10"
            />
          </Field>
          {error && (
            <p role="alert" className="text-sm text-red-700">
              {error}
            </p>
          )}
          <Button variant="outline" className="h-12" disabled={busy}>
            {busy
              ? "Đang kiểm tra…"
              : quote
                ? "Tính lại và kiểm tra đơn"
                : "Tính phí và kiểm tra đơn"}
          </Button>
        </form>
        <aside className="bg-neutral-50 p-7 lg:sticky lg:top-28">
          <h2 className="mb-6 text-xl font-semibold">Đơn hàng của bạn</h2>
          <div className="divide-y">
            {cart.map((i) => (
              <div className="flex gap-3 py-4" key={i.variant_id}>
                <img
                  className="size-18 bg-neutral-100 object-contain mix-blend-multiply"
                  src={imageUrl(i.images[0])}
                  alt=""
                />
                <div className="flex-1 text-sm">
                  <p className="font-medium">{i.name}</p>
                  <p className="mt-1 text-neutral-500">
                    EU {i.size} · SL {i.quantity}
                  </p>
                  <p className="mt-1">{money(i.quantity * i.unit_price)}</p>
                </div>
              </div>
            ))}
          </div>
          {quote ? (
            <>
              <div className="my-5 space-y-3 border-y py-5 text-sm">
                <div className="flex justify-between">
                  <span>Tiền hàng</span>
                  <span>{money(quote.subtotal)}</span>
                </div>
                <div className="flex justify-between">
                  <span>Voucher</span>
                  <span>−{money(quote.discount)}</span>
                </div>
                <div className="flex justify-between">
                  <span>Vận chuyển · {quote.weight_g / 1000} kg</span>
                  <span>{money(quote.shipping_fee)}</span>
                </div>
              </div>
              <div className="mb-6 flex justify-between font-semibold">
                <span>Tổng thanh toán</span>
                <span>{money(quote.total)}</span>
              </div>
              <Button className="h-12 w-full" disabled={busy} onClick={place}>
                {busy ? "Đang tạo đơn…" : "Xác nhận đặt hàng"}
              </Button>
            </>
          ) : (
            <p className="mt-5 border-t pt-5 text-sm leading-6 text-neutral-500">
              Điền thông tin và chọn “Tính phí và kiểm tra đơn” để xem tổng tiền
              chính xác trước khi xác nhận.
            </p>
          )}
          <p className="mt-5 flex gap-2 text-sm text-neutral-400">
            <LockKeyhole className="size-4 shrink-0" />
            Đây là cửa hàng mô phỏng. Không chuyển tiền thật.
          </p>
        </aside>
      </div>
    </div>
  );
}
export function Orders() {
  const { data, loading, error, reload } = useQuery("/orders");
  return (
    <div className="page-width py-12">
      <p className="eyebrow mb-3 text-neutral-500">Your journey</p>
      <h1 className="section-title mb-10">Đơn hàng của tôi</h1>
      {loading ? (
        <Loading />
      ) : error ? (
        <ErrorState error={error} retry={reload} />
      ) : !data.length ? (
        <Empty title="Bạn chưa có đơn hàng">
          <Button asChild>
            <Link to="/shop">Khám phá bộ sưu tập</Link>
          </Button>
        </Empty>
      ) : (
        <div className="space-y-4">
          {data.map((o) => (
            <Link
              key={o.id}
              to={"/orders/" + o.id}
              className="flex flex-wrap items-center justify-between gap-5 rounded-lg border p-6 transition hover:border-black"
            >
              <div>
                <p className="font-semibold">{o.code}</p>
                <p className="mt-2 text-sm text-neutral-500">
                  {dateTime(o.created_at)}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-4">
                <Status value={o.status} />
                <Status payment value={o.payment_status} />
                <span className="min-w-28 text-right font-semibold">
                  {money(o.total)}
                </span>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
export function OrderDetail({ admin = false }) {
  const { id } = useParams();
  const q = useQuery((admin ? "/admin" : "") + "/orders/" + id);
  const [busy, setBusy] = useState(false),
    [confirm, setConfirm] = useState(null),
    [note, setNote] = useState("");
  const transactionKey = useRef(crypto.randomUUID());
  async function act(action) {
    setBusy(true);
    try {
      if (admin)
        await api("/admin/orders/" + id + "/actions", {
          method: "POST",
          body: { action, note },
        });
      else if (action === "cancel")
        await api("/orders/" + id + "/cancel", { method: "POST" });
      else
        await api("/orders/" + id + "/payment", {
          method: "POST",
          body: { result: action, transaction_key: transactionKey.current },
        });
      transactionKey.current = crypto.randomUUID();
      setConfirm(null);
      setNote("");
      q.reload();
      toast.success("Đã cập nhật đơn hàng.");
    } catch (e) {
      toast.error(e.message);
      q.reload();
    } finally {
      setBusy(false);
    }
  }
  if (q.loading) return <Loading />;
  if (q.error) return <ErrorState error={q.error} retry={q.reload} />;
  const o = q.data;
  const actions = [];
  if (admin) {
    if (
      o.status === "PENDING" &&
      (o.payment_method === "COD" || o.payment_status === "PAID")
    )
      actions.push(["confirm", "Xác nhận đơn"]);
    if (o.status === "CONFIRMED" && !o.shipped_at)
      actions.push(["ship", "Xuất kho"]);
    if (o.status === "CONFIRMED" && o.shipped_at)
      actions.push(
        ["deliver", "Giao thành công"],
        ["return", "Nhận hàng trả về kho"],
      );
    if (["PENDING", "CONFIRMED"].includes(o.status) && !o.shipped_at)
      actions.push(["cancel", "Hủy đơn"]);
    if (
      o.payment_method === "BANK" &&
      ["PENDING", "CONFIRMED"].includes(o.status) &&
      ["UNPAID", "PENDING", "FAILED"].includes(o.payment_status)
    )
      actions.push(["confirm_payment", "Xác nhận đã nhận tiền"]);
    if (o.payment_status === "REFUND_PENDING")
      actions.push(["refund", "Hoàn tiền mô phỏng"]);
  }
  return (
    <div className={admin ? "" : "page-width py-10"}>
      <Link
        to={admin ? "/admin/orders" : "/orders"}
        className="mb-6 inline-flex items-center gap-1 text-sm text-neutral-500"
      >
        <ChevronLeft className="size-4" />
        Danh sách đơn hàng
      </Link>
      <div className="mb-8 flex flex-wrap justify-between gap-5">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight">{o.code}</h1>
          <p className="mt-2 text-sm text-neutral-500">
            Đặt lúc {dateTime(o.created_at)}
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Status value={o.status} />
          <Status payment value={o.payment_status} />
        </div>
      </div>
      {admin && (
        <div className="mb-8 flex flex-wrap gap-3">
          {actions.map(([action, label]) => (
            <Button
              key={action}
              variant={action === "cancel" ? "outline" : "default"}
              onClick={() => setConfirm([action, label])}
            >
              {label}
            </Button>
          ))}
        </div>
      )}
      <div className="grid items-start gap-8 lg:grid-cols-[1.6fr_1fr]">
        <div className="space-y-6">
          <div className="panel divide-y px-6">
            {o.items.map((i) => (
              <div key={i.id} className="flex gap-4 py-5">
                <img
                  src={imageUrl(i.image)}
                  alt={i.product_name}
                  className="size-24 bg-neutral-100 object-contain mix-blend-multiply"
                />
                <div className="flex-1">
                  <p className="font-semibold">{i.product_name}</p>
                  <p className="mt-2 text-sm text-neutral-500">
                    EU {i.size} · {i.color}
                  </p>
                  <p className="mt-1 text-sm">
                    {i.quantity} × {money(i.unit_price)}
                  </p>
                </div>
                <p className="text-sm font-semibold">
                  {money(i.quantity * i.unit_price)}
                </p>
              </div>
            ))}
          </div>
          <div className="panel p-6">
            <h2 className="mb-5 font-semibold">Lịch sử đơn hàng</h2>
            <div className="space-y-5">
              {o.events.map((e) => (
                <div key={e.id} className="border-l-2 pl-4">
                  <p className="text-sm font-medium">
                    {{
                      CREATED: "Tạo đơn và giữ hàng",
                      CANCELLED: "Hủy đơn",
                      CONFIRM: "Xác nhận đơn",
                      SHIP: "Xuất kho",
                      DELIVER: "Giao thành công",
                      RETURN: "Nhận hàng trả về",
                      REFUND: "Hoàn tiền mô phỏng",
                      CONFIRM_PAYMENT: "Xác nhận chuyển khoản",
                      PAYMENT_PAID: "Thanh toán mô phỏng thành công",
                      PAYMENT_FAILED: "Thanh toán mô phỏng thất bại",
                      PAYMENT_PENDING: "Đang chờ xác nhận chuyển khoản",
                    }[e.action] || e.action}
                  </p>
                  <p className="mt-1 text-sm text-neutral-500">
                    {dateTime(e.created_at)} · {e.actor_name || "Hệ thống"}
                  </p>
                  {e.note && (
                    <p className="mt-1 text-sm text-neutral-500">{e.note}</p>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
        <div className="space-y-6">
          <div className="panel p-6">
            <h2 className="mb-4 font-semibold">Thông tin giao hàng</h2>
            <p className="text-sm font-medium">
              {o.recipient.name} · {o.recipient.phone}
            </p>
            <p className="mt-2 text-sm leading-6 text-neutral-500">
              {o.recipient.address}, {o.recipient.ward}, {o.recipient.province}
            </p>
            {o.note && <p className="mt-3 text-sm">Ghi chú: {o.note}</p>}
            <p className="mt-4 text-sm">{statuses[o.payment_method]}</p>
            {o.shipped_at && (
              <p className="mt-2 text-sm text-neutral-500">
                Xuất kho: {dateTime(o.shipped_at)}
              </p>
            )}
          </div>
          <div className="panel space-y-3 p-6 text-sm">
            <div className="flex justify-between">
              <span>Tiền hàng</span>
              <span>{money(o.subtotal)}</span>
            </div>
            <div className="flex justify-between">
              <span>Voucher {o.voucher_code || ""}</span>
              <span>−{money(o.discount)}</span>
            </div>
            <div className="flex justify-between">
              <span>Phí vận chuyển</span>
              <span>{money(o.shipping_fee)}</span>
            </div>
            <div className="flex justify-between border-t pt-4 text-base font-semibold">
              <span>Tổng thanh toán</span>
              <span>{money(o.total)}</span>
            </div>
          </div>
          {!admin && o.status === "PENDING" && (
            <>
              <div className="panel p-6">
                {o.payment_method !== "COD" && o.payment_status !== "PAID" && (
                  <>
                    <p className="mb-4 flex gap-2 text-sm">
                      <Clock className="size-4 shrink-0" />
                      Giữ hàng đến {dateTime(o.expires_at)}
                    </p>
                    <p className="mb-5 text-sm leading-6 text-neutral-500">
                      Thanh toán mô phỏng. Không chuyển tiền thật.
                    </p>
                    {o.payment_method === "GATEWAY" ? (
                      <div className="space-y-3">
                        <Button
                          className="w-full"
                          disabled={busy}
                          onClick={() => act("success")}
                        >
                          Mô phỏng thanh toán thành công
                        </Button>
                        <Button
                          variant="outline"
                          className="w-full"
                          disabled={busy}
                          onClick={() => act("failure")}
                        >
                          Mô phỏng thanh toán thất bại
                        </Button>
                      </div>
                    ) : (
                      <>
                        <div className="mb-5 border bg-neutral-50 p-4 text-sm">
                          <div className="mb-4 flex justify-center bg-white p-3">
                            <QRCodeSVG
                              value={JSON.stringify({
                                mode: "DEMO_ONLY",
                                order: o.code,
                                amount: o.total,
                                currency: "VND",
                              })}
                              size={164}
                              marginSize={4}
                              level="M"
                              title="QR chuyển khoản mô phỏng, không dùng thanh toán thật"
                            />
                          </div>
                          <p className="mb-3 font-medium">
                            QR mô phỏng · Không chuyển tiền thật
                          </p>
                          <p>Nội dung: {o.code}</p>
                          <p className="mt-2">Số tiền: {money(o.total)}</p>
                          <p className="mt-2 text-neutral-500">
                            Admin xác nhận thủ công trong bản demo.
                          </p>
                        </div>
                        <Button
                          className="w-full"
                          disabled={busy || o.payment_status === "PENDING"}
                          onClick={() => act("pending")}
                        >
                          {o.payment_status === "PENDING"
                            ? "Đang chờ Admin xác nhận"
                            : "Báo đã chuyển khoản mô phỏng"}
                        </Button>
                      </>
                    )}
                  </>
                )}
                <Button
                  variant="outline"
                  className="mt-4 w-full"
                  disabled={busy}
                  onClick={() => setConfirm(["cancel", "Hủy đơn hàng"])}
                >
                  Hủy đơn hàng
                </Button>
              </div>
            </>
          )}
        </div>
      </div>
      <Dialog
        open={!!confirm}
        onOpenChange={(open) => !open && setConfirm(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{confirm?.[1]}</DialogTitle>
            <DialogDescription>
              {confirm?.[0] === "return"
                ? "Chỉ xác nhận sau khi đã kiểm tra hàng thực tế quay về kho."
                : "Xác nhận thực hiện thao tác cho đơn " + o.code + "."}
            </DialogDescription>
          </DialogHeader>
          <Textarea
            aria-label="Ghi chú xác nhận"
            placeholder="Ghi chú (bắt buộc khi nhận hàng trả về)"
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirm(null)}>
              Đóng
            </Button>
            <Button
              disabled={
                busy || (confirm?.[0] === "return" && note.trim().length < 5)
              }
              onClick={() => act(confirm[0])}
            >
              {busy ? "Đang xử lý…" : "Xác nhận"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
export function Account() {
  const { user, setUser, logout } = useApp();
  const navigate = useNavigate();
  const location = useLocation();
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (location.hash === "#password")
      document
        .getElementById("password")
        ?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [location.pathname, location.hash]);
  async function profile(e) {
    e.preventDefault();
    setBusy(true);
    try {
      const u = await api("/auth/profile", {
        method: "PATCH",
        body: (() => {
          const f = Object.fromEntries(new FormData(e.currentTarget));
          return {
            name: f.name,
            phone: f.phone,
            address: { province: f.province, ward: f.ward, address: f.address },
          };
        })(),
      });
      setUser(u);
      toast.success("Đã lưu thông tin.");
    } catch (e) {
      toast.error(e.message);
    } finally {
      setBusy(false);
    }
  }
  async function password(e) {
    e.preventDefault();
    setBusy(true);
    try {
      await api("/auth/password", {
        method: "POST",
        body: Object.fromEntries(new FormData(e.currentTarget)),
      });
      setUser(null);
      toast.success("Đã đổi mật khẩu. Vui lòng đăng nhập lại.");
      navigate("/login");
    } catch (e) {
      toast.error(e.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="page-width py-12">
      <h1 className="section-title mb-8">Tài khoản của bạn</h1>
      {user.must_change_password && (
        <p className="mb-6 border border-amber-200 bg-amber-50 p-4 text-amber-900">
          Admin đã đặt lại mật khẩu. Bạn cần đổi mật khẩu trước khi tiếp tục mua
          hàng.
        </p>
      )}
      <div className="grid gap-10 md:grid-cols-2">
        <form id="profile" className="panel form-grid p-6" onSubmit={profile}>
          <h2 className="text-xl font-semibold">Thông tin cá nhân</h2>
          <Field label="Email">
            <Input value={user.email} disabled />
          </Field>
          <Field label="Họ tên">
            <Input
              name="name"
              defaultValue={user.name}
              required
              minLength={2}
            />
          </Field>
          <Field label="Số điện thoại">
            <Input
              name="phone"
              defaultValue={user.phone}
              pattern="0[0-9]{9}"
              required
            />
          </Field>
          <Field label="Tỉnh/thành mặc định">
            <Input
              name="province"
              defaultValue={user.address?.province || ""}
              maxLength={100}
            />
          </Field>
          <Field label="Phường/xã mặc định">
            <Input
              name="ward"
              defaultValue={user.address?.ward || ""}
              maxLength={100}
            />
          </Field>
          <Field label="Địa chỉ mặc định">
            <Input
              name="address"
              defaultValue={user.address?.address || ""}
              maxLength={300}
            />
          </Field>
          <Button disabled={busy}>Lưu thông tin</Button>
          <Button variant="outline" type="button" asChild>
            <Link to="/orders">Xem đơn hàng</Link>
          </Button>
          {user.role === "ADMIN" && (
            <Button variant="outline" type="button" asChild>
              <Link to="/admin">Vào trang quản trị</Link>
            </Button>
          )}
        </form>
        <form
          id="password"
          className="panel form-grid h-fit scroll-mt-28 p-6"
          onSubmit={password}
        >
          <h2 className="text-xl font-semibold">Đổi mật khẩu</h2>
          <Field label="Mật khẩu hiện tại">
            <Input
              name="current_password"
              type="password"
              autoComplete="current-password"
              required
            />
          </Field>
          <Field label="Mật khẩu mới">
            <Input
              name="new_password"
              type="password"
              autoComplete="new-password"
              minLength={8}
              maxLength={128}
              required
            />
          </Field>
          <Button disabled={busy}>Đổi mật khẩu</Button>
        </form>
      </div>
      <Button
        className="mt-8"
        variant="outline"
        onClick={() => logout().then(() => navigate("/"))}
      >
        Đăng xuất
      </Button>
    </div>
  );
}
