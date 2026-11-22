import { useEffect, useRef, useState } from "react";
import {
  Link,
  NavLink,
  Outlet,
  useLocation,
  useNavigate,
  Navigate,
} from "react-router-dom";
import {
  ShoppingBag,
  Search,
  UserRound,
  Menu,
  X,
  LogOut,
  LayoutDashboard,
  Package,
  Boxes,
  ClipboardList,
  Users,
  Ticket,
  Truck,
  ChartNoAxesCombined,
  ChevronDown,
  KeyRound,
  History,
} from "lucide-react";
import { useApp } from "@/lib/state";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Loading } from "./common";
export function Logo({ light = false }) {
  return (
    <Link
      to="/"
      aria-label="Jordan Studio trang chủ"
      className={
        "inline-flex items-center gap-2.5 " + (light ? "text-white" : "")
      }
    >
      <span className="grid size-9 place-items-center bg-current">
        <span
          className={
            "text-2xl font-black italic " +
            (light ? "text-black" : "text-white")
          }
        >
          J
        </span>
      </span>
      <span className="text-xl font-black tracking-[-.07em]">
        JORDAN
        <span className="ml-1 font-normal tracking-[-.04em] max-sm:hidden">
          STUDIO
        </span>
        <span className="ml-0.5 align-top text-[10px]">®</span>
      </span>
    </Link>
  );
}
export function StoreLayout() {
  const { user, cart, logout } = useApp(),
    [menu, setMenu] = useState(false),
    [search, setSearch] = useState(false),
    [accountMenu, setAccountMenu] = useState(false);
  const navigate = useNavigate();
  const accountMenuRef = useRef(null);
  useEffect(() => {
    function closeAccountMenu(event) {
      if (!accountMenuRef.current?.contains(event.target))
        setAccountMenu(false);
    }
    function closeOnEscape(event) {
      if (event.key === "Escape") setAccountMenu(false);
    }
    document.addEventListener("pointerdown", closeAccountMenu);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeAccountMenu);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, []);
  const count = cart.reduce((s, x) => s + x.quantity, 0);
  return (
    <>
      <div className="bg-neutral-950 px-4 py-2.5 text-center text-sm tracking-wide text-white">
        FOR THE LOVE OF THE GAME.{" "}
        <span className="ml-3 text-neutral-400 max-sm:hidden">
          Bộ sưu tập Jordan dành cho bạn.
        </span>
      </div>
      <header className="sticky top-0 z-30 border-b border-neutral-200 bg-white/95 backdrop-blur">
        <div className="page-width flex h-22 items-center justify-between gap-2 lg:gap-6">
          <Logo />
          <nav className="hidden items-center gap-8 text-sm font-medium lg:flex">
            <NavLink
              to="/shop"
              className={({ isActive }) =>
                isActive ? "underline underline-offset-8" : ""
              }
            >
              Tất cả sản phẩm
            </NavLink>
            <Link to="/shop?category=air-jordan-1">Air Jordan 1</Link>
            <Link to="/shop?category=air-jordan-4">Air Jordan 4</Link>
            <Link to="/shop?category=jordan-low">Jordan Low</Link>
          </nav>
          <div className="flex items-center gap-1">
            <Button
              size="icon"
              variant="ghost"
              aria-label="Tìm kiếm"
              onClick={() => setSearch(!search)}
            >
              <Search className="size-5" />
            </Button>
            {user ? (
              <div className="relative" ref={accountMenuRef}>
                <Button
                  variant="ghost"
                  aria-label="Menu tài khoản"
                  aria-haspopup="menu"
                  aria-expanded={accountMenu}
                  onClick={() => setAccountMenu((open) => !open)}
                >
                  <UserRound className="size-5" />
                  <span className="hidden max-w-28 truncate sm:inline">
                    {user.name}
                  </span>
                  <ChevronDown className="size-4" />
                </Button>
                {accountMenu && (
                  <div
                    role="menu"
                    aria-label="Tùy chọn tài khoản"
                    className="absolute right-0 top-full z-50 mt-2 w-64 rounded-md border bg-white p-2 shadow-lg"
                  >
                    <div className="border-b px-3 py-2.5">
                      <p className="truncate text-sm font-semibold">
                        {user.name}
                      </p>
                      <p className="truncate text-xs text-neutral-500">
                        {user.email}
                      </p>
                    </div>
                    <Link
                      role="menuitem"
                      to="/account"
                      onClick={() => setAccountMenu(false)}
                      className="flex items-center gap-3 rounded px-3 py-2.5 text-sm hover:bg-neutral-100"
                    >
                      <UserRound className="size-4" /> Thông tin cá nhân
                    </Link>
                    <Link
                      role="menuitem"
                      to="/account#password"
                      onClick={() => setAccountMenu(false)}
                      className="flex items-center gap-3 rounded px-3 py-2.5 text-sm hover:bg-neutral-100"
                    >
                      <KeyRound className="size-4" /> Đổi mật khẩu
                    </Link>
                    <Link
                      role="menuitem"
                      to="/orders"
                      onClick={() => setAccountMenu(false)}
                      className="flex items-center gap-3 rounded px-3 py-2.5 text-sm hover:bg-neutral-100"
                    >
                      <History className="size-4" /> Đơn hàng của tôi
                    </Link>
                    {user.role === "ADMIN" && (
                      <Link
                        role="menuitem"
                        to="/admin"
                        onClick={() => setAccountMenu(false)}
                        className="flex items-center gap-3 rounded px-3 py-2.5 text-sm hover:bg-neutral-100"
                      >
                        <LayoutDashboard className="size-4" /> Quản trị cửa hàng
                      </Link>
                    )}
                  </div>
                )}
              </div>
            ) : (
              <Button size="icon" variant="ghost" asChild>
                <Link to="/login" aria-label="Đăng nhập tài khoản">
                  <UserRound className="size-5" />
                </Link>
              </Button>
            )}
            <Button variant="ghost" className="relative" asChild>
              <Link to="/cart" aria-label={`Giỏ hàng ${count} sản phẩm`}>
                <ShoppingBag className="size-5" />
                <span className="hidden sm:inline">Giỏ hàng</span>
                <span className="grid size-5 place-items-center rounded-full bg-black text-xs text-white">
                  {count}
                </span>
              </Link>
            </Button>
            <Button
              className="lg:hidden"
              size="icon"
              variant="ghost"
              aria-label="Menu"
              onClick={() => setMenu(!menu)}
            >
              {menu ? <X /> : <Menu />}
            </Button>
          </div>
        </div>
        {search && (
          <form
            className="page-width flex gap-3 pb-4"
            onSubmit={(e) => {
              e.preventDefault();
              navigate(
                "/shop?q=" +
                  encodeURIComponent(new FormData(e.currentTarget).get("q")),
              );
              setSearch(false);
            }}
          >
            <Input
              aria-label="Tên sản phẩm"
              name="q"
              autoFocus
              placeholder="Bạn đang tìm đôi Jordan nào?"
            />
            <Button>Tìm kiếm</Button>
          </form>
        )}
        {menu && (
          <nav
            className="page-width flex flex-col gap-4 border-t py-5 lg:hidden"
            onClick={() => setMenu(false)}
          >
            <Link to="/shop">Tất cả sản phẩm</Link>
            <Link to="/shop?category=air-jordan-1">Air Jordan 1</Link>
            <Link to="/shop?category=air-jordan-4">Air Jordan 4</Link>
            <Link to="/orders">Đơn hàng của tôi</Link>
            {user?.role === "ADMIN" && <Link to="/admin">Trang quản trị</Link>}
          </nav>
        )}
      </header>
      <main className="min-h-[60vh]">
        <Outlet />
      </main>
      <footer className="mt-16 bg-neutral-950 text-white">
        <div className="page-width grid gap-12 py-16 md:grid-cols-[2fr_1fr_1fr]">
          <div>
            <Logo light />
            <p className="mt-6 max-w-sm text-base leading-7 text-neutral-400">
              Từ sân bóng đến đường phố.
              <br />
              Tìm đôi Jordan kể câu chuyện của riêng bạn.
            </p>
            <p className="mt-6 text-sm text-neutral-500">
              Cửa hàng mô phỏng phục vụ đồ án.
            </p>
          </div>
          <div>
            <h2 className="mb-5 text-sm font-semibold uppercase tracking-wider">
              Khám phá
            </h2>
            <div className="flex flex-col gap-3 text-neutral-400">
              <Link to="/shop">Bộ sưu tập</Link>
              <Link to="/shop?category=air-jordan-1">Air Jordan 1</Link>
              <Link to="/shop?category=air-jordan-4">Air Jordan 4</Link>
            </div>
          </div>
          <div>
            <h2 className="mb-5 text-sm font-semibold uppercase tracking-wider">
              Tài khoản
            </h2>
            <div className="flex flex-col gap-3 text-neutral-400">
              <Link to="/orders">Theo dõi đơn hàng</Link>
              <Link to="/account">Thông tin tài khoản</Link>
              <Link to="/admin">Quản trị cửa hàng</Link>
              {user && (
                <button
                  className="text-left"
                  onClick={() => logout().then(() => navigate("/"))}
                >
                  Đăng xuất
                </button>
              )}
            </div>
          </div>
        </div>
        <div className="page-width flex flex-wrap justify-between gap-4 border-t border-neutral-800 py-6 text-sm text-neutral-500">
          <span>
            © {new Date().getFullYear()} Jordan Studio. Đồ án cửa hàng trực
            tuyến.
          </span>
          <span>Thanh toán và giao hàng được mô phỏng.</span>
        </div>
      </footer>
    </>
  );
}
export function Protected({ admin = false }) {
  const { user, loading } = useApp();
  const location = useLocation();
  if (loading) return <Loading />;
  if (!user)
    return (
      <Navigate
        to={admin ? "/admin/login" : "/login"}
        state={{ from: location.pathname }}
        replace
      />
    );
  if (admin && user.role !== "ADMIN") return <Navigate to="/" replace />;
  if (user.must_change_password && location.pathname !== "/account")
    return <Navigate to="/account" replace />;
  return <Outlet />;
}
const links = [
  ["", "Tổng quan", LayoutDashboard],
  ["products", "Sản phẩm", Package],
  ["orders", "Đơn hàng", ShoppingBag],
  ["inventory", "Tồn kho", Boxes],
  ["receipts", "Nhập hàng", ClipboardList],
  ["users", "Khách hàng", Users],
  ["vouchers", "Voucher", Ticket],
  ["shipping", "Phí vận chuyển", Truck],
  ["reports", "Báo cáo", ChartNoAxesCombined],
];
export function AdminLayout() {
  const { user, logout } = useApp();
  const navigate = useNavigate();
  return (
    <div className="admin-shell">
      <aside className="admin-sidebar">
        <Logo />
        <p className="mt-3 text-sm text-neutral-400">Không gian quản trị</p>
        <nav className="mt-10">
          {links.map(([path, label, Icon]) => (
            <NavLink
              end={!path}
              key={path}
              to={"/admin" + (path ? "/" + path : "")}
              className={({ isActive }) =>
                "admin-link " + (isActive ? "active" : "")
              }
            >
              <Icon className="size-4.5" />
              {label}
            </NavLink>
          ))}
        </nav>
        <div className="mt-auto pt-6 max-lg:hidden">
          <div className="mb-4 border-t pt-5 text-sm">
            <p className="font-medium">{user.name}</p>
            <p className="mt-1 truncate text-neutral-500">{user.email}</p>
          </div>
          <Button
            variant="outline"
            className="w-full"
            onClick={() => logout().then(() => navigate("/admin/login"))}
          >
            <LogOut />
            Đăng xuất
          </Button>
          <Link
            className="mt-4 block text-center text-sm text-neutral-500"
            to="/"
          >
            Xem cửa hàng
          </Link>
        </div>
      </aside>
      <main className="admin-content">
        <Outlet />
      </main>
    </div>
  );
}
