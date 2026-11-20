-- The browser talks only to Express. Supabase's public Data API must not expose
-- the application's tables (sessions, users, stock or orders).
DO $$
DECLARE table_name text; role_name text;
BEGIN
  FOREACH table_name IN ARRAY ARRAY['schema_migrations','users','sessions','categories','products','variants','shipping_rates','vouchers','cart_items','orders','order_items','order_events','payments','receipts','receipt_items','inventory_movements','media','audit_logs'] LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', table_name);
    FOREACH role_name IN ARRAY ARRAY['anon','authenticated'] LOOP
      IF EXISTS(SELECT 1 FROM pg_roles WHERE rolname=role_name) THEN
        EXECUTE format('REVOKE ALL ON TABLE public.%I FROM %I',table_name,role_name);
      END IF;
    END LOOP;
  END LOOP;
END $$;
