CREATE TABLE IF NOT EXISTS schema_migrations (name text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE users (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), email text NOT NULL UNIQUE CHECK(email=lower(email)),
 name text NOT NULL, phone text NOT NULL DEFAULT '', address jsonb NOT NULL DEFAULT '{}',
 password_hash text NOT NULL, role text NOT NULL DEFAULT 'USER' CHECK(role IN ('USER','ADMIN')),
 locked boolean NOT NULL DEFAULT false, must_change_password boolean NOT NULL DEFAULT false,
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE sessions (token_hash text PRIMARY KEY, user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE, expires_at timestamptz NOT NULL);
CREATE INDEX sessions_expiry_idx ON sessions(expires_at);
CREATE TABLE categories (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), name text NOT NULL UNIQUE, slug text NOT NULL UNIQUE);
CREATE TABLE products (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), category_id uuid NOT NULL REFERENCES categories(id),
 code text NOT NULL UNIQUE, slug text NOT NULL UNIQUE, name text NOT NULL, description text NOT NULL DEFAULT '',
 images jsonb NOT NULL DEFAULT '[]', cost numeric(16,4) NOT NULL DEFAULT 0 CHECK(cost>=0),
 margin numeric(8,4) NOT NULL DEFAULT .3 CHECK(margin>=0 AND margin<=10), discount_percent numeric(5,2) NOT NULL DEFAULT 0 CHECK(discount_percent BETWEEN 0 AND 100),
 active boolean NOT NULL DEFAULT true, featured boolean NOT NULL DEFAULT false, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE variants (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), product_id uuid NOT NULL REFERENCES products(id) ON DELETE CASCADE,
 sku text NOT NULL UNIQUE, size numeric(4,1) NOT NULL CHECK(size BETWEEN 20 AND 60), color text NOT NULL,
 weight_g integer NOT NULL DEFAULT 1200 CHECK(weight_g>0), stock integer NOT NULL DEFAULT 0,
 reserved integer NOT NULL DEFAULT 0, low_stock integer NOT NULL DEFAULT 3 CHECK(low_stock>=0),
 CHECK(stock>=0 AND reserved>=0 AND reserved<=stock), UNIQUE(product_id,size,color)
);
CREATE TABLE shipping_rates (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), zone text NOT NULL UNIQUE,
 name text NOT NULL, provinces text[] NOT NULL DEFAULT '{}', base_weight_g integer NOT NULL CHECK(base_weight_g>0),
 base_fee integer NOT NULL CHECK(base_fee>=0), extra_kg_fee integer NOT NULL CHECK(extra_kg_fee>=0),
 cod_fee integer NOT NULL DEFAULT 0 CHECK(cod_fee>=0)
);
CREATE TABLE vouchers (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), code text NOT NULL UNIQUE,
 kind text NOT NULL CHECK(kind IN ('PERCENT','FIXED')), value integer NOT NULL CHECK(value>0),
 min_order integer NOT NULL DEFAULT 0 CHECK(min_order>=0), max_discount integer CHECK(max_discount>0),
 max_uses integer NOT NULL DEFAULT 100 CHECK(max_uses>0), used_count integer NOT NULL DEFAULT 0 CHECK(used_count>=0),
 starts_at timestamptz NOT NULL DEFAULT now(), ends_at timestamptz NOT NULL,
 active boolean NOT NULL DEFAULT true, CHECK(ends_at>starts_at), CHECK(kind<>'PERCENT' OR value<=100)
);
CREATE TABLE cart_items (user_id uuid NOT NULL REFERENCES users(id), variant_id uuid NOT NULL REFERENCES variants(id), quantity integer NOT NULL CHECK(quantity BETWEEN 1 AND 99), PRIMARY KEY(user_id,variant_id));
CREATE TABLE orders (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), code text NOT NULL UNIQUE,
 user_id uuid NOT NULL REFERENCES users(id), status text NOT NULL DEFAULT 'PENDING' CHECK(status IN ('PENDING','CONFIRMED','DELIVERED','CANCELLED')),
 payment_method text NOT NULL CHECK(payment_method IN ('COD','BANK','GATEWAY')),
 payment_status text NOT NULL DEFAULT 'UNPAID' CHECK(payment_status IN ('UNPAID','PENDING','PAID','FAILED','REFUND_PENDING','REFUNDED')),
 recipient jsonb NOT NULL, note text NOT NULL DEFAULT '', subtotal integer NOT NULL CHECK(subtotal>=0),
 discount integer NOT NULL DEFAULT 0 CHECK(discount>=0), shipping_fee integer NOT NULL CHECK(shipping_fee>=0),
 total integer NOT NULL CHECK(total>=0), voucher_id uuid REFERENCES vouchers(id), voucher_code text,
 request_key uuid NOT NULL, created_at timestamptz NOT NULL DEFAULT now(), expires_at timestamptz,
 paid_at timestamptz, shipped_at timestamptz, delivered_at timestamptz, cancelled_at timestamptz,
 UNIQUE(user_id,request_key), CHECK(total=subtotal-discount+shipping_fee)
);
CREATE INDEX orders_user_time_idx ON orders(user_id,created_at DESC);
CREATE INDEX orders_expiry_idx ON orders(expires_at) WHERE status='PENDING';
CREATE TABLE order_items (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), order_id uuid NOT NULL REFERENCES orders(id), variant_id uuid NOT NULL REFERENCES variants(id),
 product_name text NOT NULL, sku text NOT NULL, size numeric(4,1) NOT NULL, color text NOT NULL, image text,
 quantity integer NOT NULL CHECK(quantity>0), unit_price integer NOT NULL CHECK(unit_price>=0), unit_cost numeric(16,4) NOT NULL,
 UNIQUE(order_id,variant_id)
);
CREATE TABLE order_events (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), order_id uuid NOT NULL REFERENCES orders(id), actor_id uuid REFERENCES users(id), action text NOT NULL, note text NOT NULL DEFAULT '', created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE payments (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), order_id uuid NOT NULL REFERENCES orders(id), transaction_key text NOT NULL UNIQUE,
 amount integer NOT NULL CHECK(amount>=0), status text NOT NULL CHECK(status IN ('PAID','FAILED','REFUNDED')),
 provider text NOT NULL DEFAULT 'SIMULATOR', actor_id uuid REFERENCES users(id), created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE receipts (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), code text NOT NULL UNIQUE, status text NOT NULL DEFAULT 'DRAFT' CHECK(status IN ('DRAFT','COMPLETED')), note text NOT NULL DEFAULT '', created_by uuid NOT NULL REFERENCES users(id), created_at timestamptz NOT NULL DEFAULT now(), completed_at timestamptz);
CREATE TABLE receipt_items (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), receipt_id uuid NOT NULL REFERENCES receipts(id) ON DELETE CASCADE, variant_id uuid NOT NULL REFERENCES variants(id), quantity integer NOT NULL CHECK(quantity>0), unit_cost integer NOT NULL CHECK(unit_cost>0), UNIQUE(receipt_id,variant_id));
CREATE TABLE inventory_movements (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), variant_id uuid NOT NULL REFERENCES variants(id),
 kind text NOT NULL CHECK(kind IN ('RECEIPT','SALE','RETURN','OPENING')), quantity integer NOT NULL CHECK(quantity<>0),
 order_id uuid REFERENCES orders(id), receipt_id uuid REFERENCES receipts(id), actor_id uuid REFERENCES users(id),
 note text NOT NULL DEFAULT '', created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX inventory_history_idx ON inventory_movements(variant_id,created_at);
CREATE UNIQUE INDEX inventory_order_unique_idx ON inventory_movements(order_id,variant_id,kind) WHERE order_id IS NOT NULL;
CREATE TABLE media (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), content_type text NOT NULL, data bytea NOT NULL, created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE audit_logs (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), actor_id uuid REFERENCES users(id), action text NOT NULL, entity_id text, details jsonb NOT NULL DEFAULT '{}', created_at timestamptz NOT NULL DEFAULT now());
