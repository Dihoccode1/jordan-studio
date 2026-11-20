import { useState, useEffect } from "react";
import {
  Link,
  useSearchParams,
  useParams,
  useNavigate,
} from "react-router-dom";
import {
  ShoppingBag,
  Check,
  SlidersHorizontal,
  Minus,
  Plus,
  Truck,
  ShieldCheck,
  RotateCcw,
  ChevronLeft,
  ChevronRight,
  MoveUpRight,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import { Badge } from "@/components/ui/badge";
import { Field, Loading, ErrorState, Empty } from "@/components/common";
import { useQuery, useApp } from "@/lib/state";
import { api, imageUrl } from "@/lib/api";
import { money, cn } from "@/lib/utils";
import { toast } from "sonner";
export function ProductCard({ product }) {
  return (
    <Link className="product-card block" to={"/product/" + product.slug}>
      <div className="product-image">
        <img
          src={imageUrl(product.images[0])}
          alt={product.name}
          loading="lazy"
        />
        {product.discount_percent > 0 && (
          <Badge className="absolute left-4 top-4 rounded-none bg-white text-black">
            −{product.discount_percent}%
          </Badge>
        )}
        <span className="absolute bottom-4 right-4 grid size-9 place-items-center rounded-full bg-white opacity-0 transition group-hover:opacity-100">
          <Plus className="size-4" />
        </span>
      </div>
      <div className="mt-4 flex justify-between gap-3">
        <div>
          <h3 className="font-semibold tracking-tight">{product.name}</h3>
          <p className="mt-1 text-sm text-neutral-500">
            {product.variants[0]?.color.split(" · ")[0] ||
              product.category_name}
          </p>
        </div>
        <div className="text-right">
          <p className="whitespace-nowrap text-sm font-semibold">
            {money(product.price)}
          </p>
          {product.original_price > product.price && (
            <p className="mt-1 text-sm text-neutral-400 line-through">
              {money(product.original_price)}
            </p>
          )}
        </div>
      </div>
      <p className="mt-2 text-sm text-neutral-400">
        {[...new Set(product.variants.map((v) => v.color))].length} phối màu ·
        Size EU
      </p>
    </Link>
  );
}
export function Home() {
  const { data, error, loading, reload } = useQuery(
    "/products?featured=true&limit=4",
  );
  return (
    <div className="fade-in">
      <section className="page-width pt-7">
        <div className="hero">
          <div className="relative z-10 px-7 py-14 md:px-12 lg:py-20">
            <p className="eyebrow mb-7">The Jordan collection</p>
            <h1 className="display text-[clamp(3.5rem,5.5vw,6rem)]">
              MỘT BIỂU TƯỢNG.
              <br />
              <span className="text-neutral-400">
                DẤU ẤN
                <br />
                CỦA BẠN.
              </span>
            </h1>
            <p className="mb-8 mt-7 max-w-sm text-base leading-7 text-neutral-600">
              Di sản trên sân bóng. Cá tính trên đường phố.
              <br />
              Khám phá những đôi Jordan dành cho bạn.
            </p>
            <Button asChild className="h-12 rounded-none px-7">
              <Link to="/shop">Khám phá bộ sưu tập</Link>
            </Button>
          </div>
          <div className="hero-image">
            <span className="hero-mark" aria-hidden="true">
              AIR
            </span>
            <img
              src="/assets/chicago.png"
              alt="Air Jordan 1 Chicago đỏ trắng đen"
              fetchPriority="high"
            />
            <div className="hero-caption">
              <p className="text-sm font-semibold">
                AIR JORDAN 1 RETRO HIGH OG
              </p>
              <p className="mt-1 text-sm text-neutral-500">
                Chicago / The original attitude
              </p>
            </div>
          </div>
        </div>
      </section>
      <div className="page-width grid grid-cols-1 gap-5 border-b py-7 text-sm sm:grid-cols-3">
        <p className="flex items-center justify-center gap-3">
          <ShieldCheck className="size-4" />
          Thông tin rõ ràng, giá minh bạch
        </p>
        <p className="flex items-center justify-center gap-3">
          <Truck className="size-4" />
          Phí ship hiển thị trước khi đặt hàng
        </p>
        <p className="flex items-center justify-center gap-3">
          <ShoppingBag className="size-4" />
          Chọn size EU, theo dõi đơn dễ dàng
        </p>
      </div>
      <section className="page-width py-16">
        <div className="mb-9 flex items-end justify-between gap-5">
          <div>
            <p className="eyebrow mb-3 text-neutral-500">Selected for you</p>
            <h2 className="section-title">Những đôi giày tạo dấu ấn.</h2>
          </div>
          <Link
            to="/shop"
            className="shrink-0 border-b border-black pb-1 text-sm max-sm:hidden"
          >
            Xem tất cả sản phẩm
          </Link>
        </div>
        {loading ? (
          <Loading />
        ) : error ? (
          <ErrorState error={error} retry={reload} />
        ) : (
          <div className="grid grid-cols-2 gap-x-5 gap-y-9 lg:grid-cols-4">
            {data.items.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        )}
      </section>
      <section className="page-width">
        <div className="grid overflow-hidden bg-neutral-950 text-white md:grid-cols-2">
          <div className="relative min-h-72 overflow-hidden bg-[#ebeded]">
            <img
              className="h-full w-full object-contain mix-blend-multiply"
              src="/assets/military-blue.jpg"
              alt="Air Jordan 4 Military Blue"
              loading="lazy"
            />
          </div>
          <div className="flex flex-col items-start justify-center p-10 lg:p-16">
            <p className="eyebrow mb-5 text-neutral-400">Beyond the court</p>
            <h2 className="display mb-6 text-5xl lg:text-6xl">
              KHÔNG CHỈ
              <br />
              LÀ MỘT ĐÔI GIÀY.
            </h2>
            <p className="mb-8 max-w-sm leading-7 text-neutral-400">
              Một thiết kế mang tinh thần thể thao, một phần cá tính bạn mang
              theo mỗi ngày.
            </p>
            <Button variant="secondary" asChild className="rounded-none">
              <Link to="/shop?category=air-jordan-4">
                Khám phá Air Jordan 4
              </Link>
            </Button>
          </div>
        </div>
      </section>
    </div>
  );
}
export function Shop() {
  const [params, setParams] = useSearchParams();
  const { data, error, loading, reload } = useQuery(
    "/products?" + params.toString(),
  );
  const { data: categories } = useQuery("/categories");
  const [filters, setFilters] = useState(false);
  const change = (key, value) =>
    setParams((prev) => {
      const p = new URLSearchParams(prev);
      value ? p.set(key, value) : p.delete(key);
      p.delete("page");
      return p;
    });
  return (
    <div className="page-width py-12 fade-in">
      <div className="mb-10">
        <p className="eyebrow mb-3 text-neutral-500">Find your next pair</p>
        <h1 className="section-title">Bộ sưu tập Jordan</h1>
        <p className="mt-4 text-neutral-500">
          Những thiết kế mang tính biểu tượng. Phối màu dành riêng cho bạn.
        </p>
      </div>
      <div className="mb-8 flex flex-wrap items-center justify-between gap-4 border-y py-4">
        <div className="flex items-center gap-4">
          <Button variant="outline" onClick={() => setFilters(!filters)}>
            <SlidersHorizontal className="size-4" />
            Bộ lọc
          </Button>
          <p className="text-sm text-neutral-500">
            {data?.total ?? "…"} sản phẩm
          </p>
        </div>
        <select
          aria-label="Sắp xếp sản phẩm"
          className="native-select"
          value={params.get("sort") || "newest"}
          onChange={(e) => change("sort", e.target.value)}
        >
          <option value="newest">Mới nhất</option>
          <option value="price_asc">Giá tăng dần</option>
          <option value="price_desc">Giá giảm dần</option>
          <option value="name">Tên sản phẩm</option>
        </select>
      </div>
      <div className={cn("grid gap-8", filters && "lg:grid-cols-[230px_1fr]")}>
        {filters && (
          <aside className="space-y-6">
            <Field label="Tìm kiếm">
              <Input
                value={params.get("q") || ""}
                placeholder="Tên hoặc mã giày"
                onChange={(e) => change("q", e.target.value)}
              />
            </Field>
            <Field label="Dòng sản phẩm">
              <select
                className="native-select w-full"
                value={params.get("category") || ""}
                onChange={(e) => change("category", e.target.value)}
              >
                <option value="">Tất cả</option>
                {categories?.map((c) => (
                  <option value={c.slug} key={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Giá từ">
              <Input
                type="number"
                min="0"
                value={params.get("min") || ""}
                onChange={(e) => change("min", e.target.value)}
                placeholder="0 đ"
              />
            </Field>
            <Field label="Giá đến">
              <Input
                type="number"
                min="0"
                value={params.get("max") || ""}
                onChange={(e) => change("max", e.target.value)}
                placeholder="Không giới hạn"
              />
            </Field>
            <Button variant="ghost" onClick={() => setParams({})}>
              Xóa bộ lọc
            </Button>
          </aside>
        )}
        <div>
          {loading ? (
            <Loading />
          ) : error ? (
            <ErrorState error={error} retry={reload} />
          ) : data.items.length ? (
            <>
              <div
                className={cn(
                  "grid grid-cols-2 gap-x-5 gap-y-10",
                  filters ? "xl:grid-cols-3" : "lg:grid-cols-4",
                )}
              >
                {data.items.map((p) => (
                  <ProductCard key={p.id} product={p} />
                ))}
              </div>
              {data.pages > 1 && (
                <div className="mt-12 flex items-center justify-center gap-4">
                  <Button
                    variant="outline"
                    disabled={data.page <= 1}
                    aria-label="Trang trước"
                    onClick={() =>
                      setParams((p) => {
                        p.set("page", data.page - 1);
                        return p;
                      })
                    }
                  >
                    <ChevronLeft />
                  </Button>
                  <span>
                    Trang {data.page} / {data.pages}
                  </span>
                  <Button
                    variant="outline"
                    disabled={data.page >= data.pages}
                    aria-label="Trang sau"
                    onClick={() =>
                      setParams((p) => {
                        p.set("page", data.page + 1);
                        return p;
                      })
                    }
                  >
                    <ChevronRight />
                  </Button>
                </div>
              )}
            </>
          ) : (
            <Empty
              title="Không tìm thấy sản phẩm"
              description="Thử từ khóa hoặc khoảng giá khác."
            >
              <Button onClick={() => setParams({})}>Xóa bộ lọc</Button>
            </Empty>
          )}
        </div>
      </div>
    </div>
  );
}
export function Product() {
  const { slug } = useParams(),
    { data: p, error, loading, reload } = useQuery("/products/" + slug);
  const { user, cart, setCart } = useApp(),
    navigate = useNavigate();
  const [color, setColor] = useState(""),
    [variant, setVariant] = useState(null),
    [quantity, setQuantity] = useState(1),
    [busy, setBusy] = useState(false),
    [photo, setPhoto] = useState(0);
  useEffect(() => {
    setColor("");
    setVariant(null);
    setPhoto(0);
    setQuantity(1);
  }, [slug]);
  if (loading) return <Loading />;
  if (error) return <ErrorState error={error} retry={reload} />;
  const colors = [...new Set(p.variants.map((v) => v.color))],
    selectedColor = color || colors[0];
  async function add() {
    if (!user) {
      navigate("/login", { state: { from: "/product/" + slug } });
      return;
    }
    if (!variant) {
      toast.error("Hãy chọn size giày.");
      return;
    }
    setBusy(true);
    try {
      const existing = cart.find((c) => c.variant_id === variant.id);
      setCart(
        await api("/cart/" + variant.id, {
          method: "PUT",
          body: { quantity: quantity + (existing?.quantity || 0) },
        }),
      );
      toast.success("Đã thêm vào giỏ hàng", {
        action: { label: "Xem giỏ", onClick: () => navigate("/cart") },
      });
    } catch (e) {
      toast.error(e.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="page-width py-8 fade-in">
      <div className="mb-7 flex gap-2 text-sm text-neutral-500">
        <Link to="/shop">Bộ sưu tập</Link>
        <span>/</span>
        <span>{p.name}</span>
      </div>
      <div className="grid gap-10 lg:grid-cols-[1.2fr_1fr]">
        <div>
          <div className="product-image">
            <img src={imageUrl(p.images[photo])} alt={p.name} />
          </div>
          {p.images.length > 1 && (
            <div className="mt-4 flex gap-3">
              {p.images.map((url, i) => (
                <button
                  key={url}
                  aria-label={"Ảnh " + (i + 1)}
                  onClick={() => setPhoto(i)}
                  className={cn(
                    "size-20 border bg-neutral-100",
                    photo === i && "border-black",
                  )}
                >
                  <img
                    src={imageUrl(url)}
                    className="size-full object-contain"
                    alt=""
                  />
                </button>
              ))}
            </div>
          )}
        </div>
        <div className="lg:px-6 lg:pt-4">
          <p className="eyebrow mb-4 text-neutral-500">{p.category_name}</p>
          <h1 className="mb-3 text-4xl font-semibold tracking-[-.05em]">
            {p.name}
          </h1>
          <p className="text-neutral-500">{selectedColor}</p>
          <div className="my-7 flex items-center gap-4 text-2xl font-semibold">
            {money(p.price)}
            {p.original_price > p.price && (
              <span className="text-lg font-normal text-neutral-400 line-through">
                {money(p.original_price)}
              </span>
            )}
          </div>
          <Separator />
          <div className="my-7">
            <p className="field-label">Phối màu</p>
            <div className="flex flex-wrap gap-2">
              {colors.map((c) => (
                <button
                  key={c}
                  className={cn(
                    "rounded-md border px-4 py-2 text-sm",
                    selectedColor === c
                      ? "border-black bg-black text-white"
                      : "",
                  )}
                  onClick={() => {
                    setColor(c);
                    setVariant(null);
                  }}
                >
                  {c.split(" · ")[0]}
                </button>
              ))}
            </div>
          </div>
          <div className="mb-6">
            <div className="mb-3 flex justify-between">
              <p className="text-sm font-semibold">Chọn size EU</p>
              <span className="text-sm text-neutral-500">
                Tồn kho theo size
              </span>
            </div>
            <div className="grid grid-cols-5 gap-2">
              {p.variants
                .filter((v) => v.color === selectedColor)
                .map((v) => (
                  <button
                    key={v.id}
                    disabled={v.available <= 0}
                    onClick={() => {
                      setVariant(v);
                      setQuantity(1);
                    }}
                    className={cn(
                      "h-12 rounded-md border text-sm transition disabled:bg-neutral-50 disabled:text-neutral-300 disabled:line-through",
                      variant?.id === v.id
                        ? "border-black bg-black text-white"
                        : "hover:border-black",
                    )}
                  >
                    {v.size}
                  </button>
                ))}
            </div>
            <p className="mt-3 min-h-5 text-sm text-neutral-500">
              {variant
                ? `Còn ${variant.available} đôi cho size ${variant.size}`
                : "Chọn size để kiểm tra số lượng còn lại."}
            </p>
          </div>
          <div className="mb-4 flex items-center gap-4">
            <div className="flex items-center rounded-md border">
              <Button
                size="icon"
                variant="ghost"
                aria-label="Giảm số lượng"
                disabled={quantity <= 1}
                onClick={() => setQuantity((q) => q - 1)}
              >
                <Minus className="size-4" />
              </Button>
              <span className="w-10 text-center">{quantity}</span>
              <Button
                size="icon"
                variant="ghost"
                aria-label="Tăng số lượng"
                disabled={
                  !variant || quantity >= variant.available || quantity >= 99
                }
                onClick={() => setQuantity((q) => q + 1)}
              >
                <Plus className="size-4" />
              </Button>
            </div>
            <span className="text-sm text-neutral-500">Số lượng</span>
          </div>
          <Button
            className="h-13 w-full"
            disabled={busy || !variant}
            onClick={add}
          >
            <ShoppingBag />
            {busy ? "Đang thêm…" : "Thêm vào giỏ hàng"}
          </Button>
          <div className="mt-8 space-y-3 border-y py-5 text-sm text-neutral-600">
            <p className="flex gap-3">
              <Truck className="size-4" />
              Tính phí giao hàng theo địa chỉ và cân nặng.
            </p>
            <p className="flex gap-3">
              <ShieldCheck className="size-4" />
              Giá được xác nhận lại trước khi đặt hàng.
            </p>
          </div>
          <details className="mt-6" open>
            <summary className="cursor-pointer font-medium">
              Thông tin sản phẩm
            </summary>
            <p className="mt-4 text-sm leading-7 text-neutral-500">
              {p.description}
            </p>
            <p className="mt-4 text-sm text-neutral-500">
              Mã sản phẩm: {p.code}
            </p>
          </details>
        </div>
      </div>
    </div>
  );
}
