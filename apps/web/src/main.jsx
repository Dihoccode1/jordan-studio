import React, { useEffect } from "react";
import { createRoot } from "react-dom/client";
import {
  BrowserRouter,
  Routes,
  Route,
  useLocation,
  Link,
} from "react-router-dom";
import { Toaster } from "sonner";
import { AppProvider } from "./lib/state";
import { StoreLayout, Protected, AdminLayout } from "./components/layout";
import { Home, Shop, Product } from "./pages/store";
import {
  AuthPage,
  Cart,
  Checkout,
  Orders,
  OrderDetail,
  Account,
} from "./pages/customer";
const lazyAdmin = (name) =>
  React.lazy(() => import("./pages/admin").then((m) => ({ default: m[name] })));
const Dashboard = lazyAdmin("Dashboard"),
  AdminProducts = lazyAdmin("AdminProducts"),
  AdminOrders = lazyAdmin("AdminOrders"),
  AdminUsers = lazyAdmin("AdminUsers"),
  AdminVouchers = lazyAdmin("AdminVouchers"),
  AdminShipping = lazyAdmin("AdminShipping"),
  AdminInventory = lazyAdmin("AdminInventory"),
  AdminReceipts = lazyAdmin("AdminReceipts"),
  AdminReports = lazyAdmin("AdminReports");
import { Empty, Loading } from "./components/common";
import { Button } from "./components/ui/button";
import "./index.css";
class ErrorBoundary extends React.Component {
  state = { error: null };
  static getDerivedStateFromError(error) {
    return { error };
  }
  render() {
    return this.state.error ? (
      <div className="page-width py-24">
        <h1 className="text-2xl font-semibold">Không thể hiển thị trang.</h1>
        <p className="my-5 text-neutral-500">Vui lòng tải lại để tiếp tục.</p>
        <Button onClick={() => window.location.reload()}>Tải lại trang</Button>
      </div>
    ) : (
      this.props.children
    );
  }
}
function ScrollReset() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}
function App() {
  return (
    <ErrorBoundary>
      <BrowserRouter>
        <AppProvider>
          <ScrollReset />
          <React.Suspense fallback={<Loading />}>
            <Routes>
              <Route element={<StoreLayout />}>
                <Route index element={<Home />} />
                <Route path="shop" element={<Shop />} />
                <Route path="product/:slug" element={<Product />} />
                <Route path="login" element={<AuthPage />} />
                <Route element={<Protected />}>
                  <Route path="cart" element={<Cart />} />
                  <Route path="checkout" element={<Checkout />} />
                  <Route path="orders" element={<Orders />} />
                  <Route path="orders/:id" element={<OrderDetail />} />
                  <Route path="account" element={<Account />} />
                </Route>
                <Route
                  path="*"
                  element={
                    <Empty title="Không tìm thấy trang">
                      <Button asChild>
                        <Link to="/">Về trang chủ</Link>
                      </Button>
                    </Empty>
                  }
                />
              </Route>
              <Route path="admin/login" element={<AuthPage admin />} />
              <Route element={<Protected admin />}>
                <Route path="admin" element={<AdminLayout />}>
                  <Route index element={<Dashboard />} />
                  <Route path="products" element={<AdminProducts />} />
                  <Route path="orders" element={<AdminOrders />} />
                  <Route path="orders/:id" element={<OrderDetail admin />} />
                  <Route path="inventory" element={<AdminInventory />} />
                  <Route path="receipts" element={<AdminReceipts />} />
                  <Route path="users" element={<AdminUsers />} />
                  <Route path="vouchers" element={<AdminVouchers />} />
                  <Route path="shipping" element={<AdminShipping />} />
                  <Route path="reports" element={<AdminReports />} />
                </Route>
              </Route>
            </Routes>
          </React.Suspense>
          <Toaster richColors position="top-right" closeButton />
        </AppProvider>
      </BrowserRouter>
    </ErrorBoundary>
  );
}
const root =
  import.meta.hot?.data.root || createRoot(document.getElementById("root"));
if (import.meta.hot) import.meta.hot.data.root = root;
root.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
