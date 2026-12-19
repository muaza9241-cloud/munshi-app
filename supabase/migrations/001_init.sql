-- Munshi Phase 1: Initial Schema + Row Level Security (RLS)
-- All monetary values are stored in integer PAISA (1 PKR = 100 paisa).
-- Ledger entries are immutable/append-only: undo is recorded as voiding with reason + audit_log.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ---------------------------------------------------------------------------
-- 1. Core Shop & Membership Tables
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.shops (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL CHECK (char_length(trim(name)) > 0),
  owner_user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  phone text,
  city text,
  currency text NOT NULL DEFAULT 'PKR',
  default_language text NOT NULL DEFAULT 'roman_ur' CHECK (default_language IN ('roman_ur', 'ur', 'en')),
  default_credit_limit_paisa bigint NOT NULL DEFAULT 500000 CHECK (default_credit_limit_paisa >= 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.shop_members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  shop_id uuid NOT NULL REFERENCES public.shops(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role text NOT NULL DEFAULT 'staff' CHECK (role IN ('owner', 'staff')),
  display_name text,
  phone text,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (shop_id, user_id)
);

-- ---------------------------------------------------------------------------
-- 2. Khata (Customers & Immutable Ledger Entries)
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.customers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  shop_id uuid NOT NULL REFERENCES public.shops(id) ON DELETE CASCADE,
  name text NOT NULL CHECK (char_length(trim(name)) > 0),
  phone text,
  whatsapp_phone text,
  address text,
  credit_limit_paisa bigint NOT NULL DEFAULT 500000 CHECK (credit_limit_paisa >= 0),
  due_days integer NOT NULL DEFAULT 15 CHECK (due_days >= 1 AND due_days <= 365),
  notes text,
  is_archived boolean NOT NULL DEFAULT false,
  client_mutation_id text,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.ledger_entries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  shop_id uuid NOT NULL REFERENCES public.shops(id) ON DELETE CASCADE,
  customer_id uuid NOT NULL REFERENCES public.customers(id) ON DELETE CASCADE,
  entry_type text NOT NULL CHECK (entry_type IN ('udhaar', 'payment')),
  amount_paisa bigint NOT NULL CHECK (amount_paisa > 0),
  note text,
  due_date date,
  reference_sale_id uuid,
  is_voided boolean NOT NULL DEFAULT false,
  voided_at timestamptz,
  voided_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  void_reason text,
  client_mutation_id text,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT ledger_void_requires_reason CHECK (
    (is_voided = false AND voided_at IS NULL AND void_reason IS NULL)
    OR (is_voided = true AND voided_at IS NOT NULL AND char_length(trim(coalesce(void_reason, ''))) > 0)
  )
);

-- ---------------------------------------------------------------------------
-- 3. Inventory, Sales, Suppliers, Purchases, Expenses (Schema Ready for Later Phases)
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  shop_id uuid NOT NULL REFERENCES public.shops(id) ON DELETE CASCADE,
  name text NOT NULL CHECK (char_length(trim(name)) > 0),
  urdu_name text,
  sku text,
  unit text NOT NULL DEFAULT 'piece',
  cost_paisa bigint NOT NULL DEFAULT 0 CHECK (cost_paisa >= 0),
  sale_price_paisa bigint NOT NULL DEFAULT 0 CHECK (sale_price_paisa >= 0),
  stock_qty numeric(12, 3) NOT NULL DEFAULT 0,
  low_stock_threshold numeric(12, 3) NOT NULL DEFAULT 5,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.stock_movements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  shop_id uuid NOT NULL REFERENCES public.shops(id) ON DELETE CASCADE,
  item_id uuid NOT NULL REFERENCES public.items(id) ON DELETE CASCADE,
  movement_type text NOT NULL CHECK (movement_type IN ('in', 'out', 'adjustment')),
  qty_delta numeric(12, 3) NOT NULL,
  unit_cost_paisa bigint CHECK (unit_cost_paisa IS NULL OR unit_cost_paisa >= 0),
  note text,
  reference_type text,
  reference_id uuid,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.sales (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  shop_id uuid NOT NULL REFERENCES public.shops(id) ON DELETE CASCADE,
  customer_id uuid REFERENCES public.customers(id) ON DELETE SET NULL,
  payment_mode text NOT NULL CHECK (payment_mode IN ('cash', 'udhaar', 'split')),
  total_paisa bigint NOT NULL CHECK (total_paisa >= 0),
  paid_paisa bigint NOT NULL DEFAULT 0 CHECK (paid_paisa >= 0),
  udhaar_paisa bigint NOT NULL DEFAULT 0 CHECK (udhaar_paisa >= 0),
  note text,
  is_voided boolean NOT NULL DEFAULT false,
  void_reason text,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.sale_lines (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  shop_id uuid NOT NULL REFERENCES public.shops(id) ON DELETE CASCADE,
  sale_id uuid NOT NULL REFERENCES public.sales(id) ON DELETE CASCADE,
  item_id uuid REFERENCES public.items(id) ON DELETE SET NULL,
  item_name text NOT NULL,
  qty numeric(12, 3) NOT NULL CHECK (qty > 0),
  unit_price_paisa bigint NOT NULL CHECK (unit_price_paisa >= 0),
  line_total_paisa bigint NOT NULL CHECK (line_total_paisa >= 0),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.suppliers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  shop_id uuid NOT NULL REFERENCES public.shops(id) ON DELETE CASCADE,
  name text NOT NULL CHECK (char_length(trim(name)) > 0),
  phone text,
  company text,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.purchases (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  shop_id uuid NOT NULL REFERENCES public.shops(id) ON DELETE CASCADE,
  supplier_id uuid REFERENCES public.suppliers(id) ON DELETE SET NULL,
  total_paisa bigint NOT NULL CHECK (total_paisa >= 0),
  paid_paisa bigint NOT NULL DEFAULT 0 CHECK (paid_paisa >= 0),
  invoice_no text,
  note text,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.purchase_lines (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  shop_id uuid NOT NULL REFERENCES public.shops(id) ON DELETE CASCADE,
  purchase_id uuid NOT NULL REFERENCES public.purchases(id) ON DELETE CASCADE,
  item_id uuid REFERENCES public.items(id) ON DELETE SET NULL,
  item_name text NOT NULL,
  qty numeric(12, 3) NOT NULL CHECK (qty > 0),
  unit_cost_paisa bigint NOT NULL CHECK (unit_cost_paisa >= 0),
  line_total_paisa bigint NOT NULL CHECK (line_total_paisa >= 0),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.expenses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  shop_id uuid NOT NULL REFERENCES public.shops(id) ON DELETE CASCADE,
  category text NOT NULL,
  amount_paisa bigint NOT NULL CHECK (amount_paisa > 0),
  note text,
  expense_date date NOT NULL DEFAULT CURRENT_DATE,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- ---------------------------------------------------------------------------
-- 4. Offline Sync Queue, Audit Log & Distributor Orders Placeholder
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.pending_actions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  shop_id uuid NOT NULL REFERENCES public.shops(id) ON DELETE CASCADE,
  user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  action_type text NOT NULL,
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'synced', 'failed')),
  error_message text,
  client_mutation_id text,
  created_at timestamptz NOT NULL DEFAULT now(),
  processed_at timestamptz
);

CREATE TABLE IF NOT EXISTS public.audit_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  shop_id uuid NOT NULL REFERENCES public.shops(id) ON DELETE CASCADE,
  actor_user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  action text NOT NULL,
  entity_type text NOT NULL,
  entity_id uuid NOT NULL,
  before_data jsonb,
  after_data jsonb,
  reason text,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Placeholder table for future distributor ordering integration
CREATE TABLE IF NOT EXISTS public.distributor_orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  shop_id uuid NOT NULL REFERENCES public.shops(id) ON DELETE CASCADE,
  supplier_id uuid REFERENCES public.suppliers(id) ON DELETE SET NULL,
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'submitted', 'confirmed', 'delivered', 'cancelled')),
  items_json jsonb NOT NULL DEFAULT '[]'::jsonb,
  estimated_total_paisa bigint NOT NULL DEFAULT 0 CHECK (estimated_total_paisa >= 0),
  notes text,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- ---------------------------------------------------------------------------
-- 5. Indexes & Computed View
-- ---------------------------------------------------------------------------

CREATE INDEX IF NOT EXISTS idx_shop_members_user ON public.shop_members (user_id, shop_id);
CREATE INDEX IF NOT EXISTS idx_customers_shop ON public.customers (shop_id, is_archived);
CREATE UNIQUE INDEX IF NOT EXISTS idx_customers_client_mutation
  ON public.customers (shop_id, client_mutation_id) WHERE client_mutation_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_ledger_shop_customer ON public.ledger_entries (shop_id, customer_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_ledger_due_date ON public.ledger_entries (shop_id, due_date) WHERE is_voided = false;
CREATE UNIQUE INDEX IF NOT EXISTS idx_ledger_client_mutation
  ON public.ledger_entries (shop_id, client_mutation_id) WHERE client_mutation_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_items_shop ON public.items (shop_id, is_active);
CREATE INDEX IF NOT EXISTS idx_sales_shop_created ON public.sales (shop_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_shop_created ON public.audit_log (shop_id, created_at DESC);

-- Authoritative balance view computed strictly from non-voided ledger_entries
CREATE OR REPLACE VIEW public.customer_balances
WITH (security_invoker = true) AS
SELECT
  c.id AS customer_id,
  c.shop_id,
  COALESCE(
    SUM(
      CASE
        WHEN le.is_voided = false AND le.entry_type = 'udhaar' THEN le.amount_paisa
        WHEN le.is_voided = false AND le.entry_type = 'payment' THEN -le.amount_paisa
        ELSE 0
      END
    ),
    0
  )::bigint AS balance_paisa,
  MAX(le.created_at) FILTER (WHERE le.is_voided = false) AS last_activity_at,
  MIN(le.due_date) FILTER (WHERE le.is_voided = false AND le.entry_type = 'udhaar' AND le.due_date IS NOT NULL) AS earliest_due_date
FROM public.customers c
LEFT JOIN public.ledger_entries le ON le.customer_id = c.id
GROUP BY c.id, c.shop_id;

-- ---------------------------------------------------------------------------
-- 6. Immutability & Updated-At Triggers
-- ---------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.touch_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_shops_updated_at
  BEFORE UPDATE ON public.shops
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

CREATE TRIGGER trg_customers_updated_at
  BEFORE UPDATE ON public.customers
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

CREATE TRIGGER trg_items_updated_at
  BEFORE UPDATE ON public.items
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

CREATE TRIGGER trg_suppliers_updated_at
  BEFORE UPDATE ON public.suppliers
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

CREATE TRIGGER trg_distributor_orders_updated_at
  BEFORE UPDATE ON public.distributor_orders
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

-- Enforce append-only / void-only rule on ledger_entries
CREATE OR REPLACE FUNCTION public.enforce_ledger_immutability()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'ledger_entries cannot be deleted; void the entry with a reason instead.';
  END IF;

  IF TG_OP = 'UPDATE' THEN
    IF OLD.is_voided = true THEN
      RAISE EXCEPTION 'A voided ledger entry cannot be modified.';
    END IF;

    IF NEW.id IS DISTINCT FROM OLD.id
      OR NEW.shop_id IS DISTINCT FROM OLD.shop_id
      OR NEW.customer_id IS DISTINCT FROM OLD.customer_id
      OR NEW.entry_type IS DISTINCT FROM OLD.entry_type
      OR NEW.amount_paisa IS DISTINCT FROM OLD.amount_paisa
      OR NEW.note IS DISTINCT FROM OLD.note
      OR NEW.due_date IS DISTINCT FROM OLD.due_date
      OR NEW.reference_sale_id IS DISTINCT FROM OLD.reference_sale_id
      OR NEW.client_mutation_id IS DISTINCT FROM OLD.client_mutation_id
      OR NEW.created_by IS DISTINCT FROM OLD.created_by
      OR NEW.created_at IS DISTINCT FROM OLD.created_at
    THEN
      RAISE EXCEPTION 'Ledger entry financial fields are immutable; only voiding is allowed.';
    END IF;

    IF NEW.is_voided = false THEN
      RAISE EXCEPTION 'Ledger entries can only be updated to set is_voided = true.';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_ledger_immutable
  BEFORE UPDATE OR DELETE ON public.ledger_entries
  FOR EACH ROW EXECUTE FUNCTION public.enforce_ledger_immutability();

-- ---------------------------------------------------------------------------
-- 7. Row Level Security (RLS) Helpers & Policies
-- ---------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.is_shop_member(target_shop_id uuid)
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.shop_members sm
    WHERE sm.shop_id = target_shop_id
      AND sm.user_id = auth.uid()
      AND sm.is_active = true
  )
  OR EXISTS (
    SELECT 1
    FROM public.shops s
    WHERE s.id = target_shop_id
      AND s.owner_user_id = auth.uid()
  );
$$;

CREATE OR REPLACE FUNCTION public.is_shop_owner(target_shop_id uuid)
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.shops s
    WHERE s.id = target_shop_id
      AND s.owner_user_id = auth.uid()
  )
  OR EXISTS (
    SELECT 1
    FROM public.shop_members sm
    WHERE sm.shop_id = target_shop_id
      AND sm.user_id = auth.uid()
      AND sm.role = 'owner'
      AND sm.is_active = true
  );
$$;

ALTER TABLE public.shops ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shop_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ledger_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.stock_movements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sales ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sale_lines ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.suppliers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.purchases ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.purchase_lines ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.expenses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pending_actions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_log ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.distributor_orders ENABLE ROW LEVEL SECURITY;

-- shops policies
CREATE POLICY "shops_select_member" ON public.shops
  FOR SELECT USING (public.is_shop_member(id));

CREATE POLICY "shops_insert_owner" ON public.shops
  FOR INSERT WITH CHECK (owner_user_id = auth.uid());

CREATE POLICY "shops_update_owner" ON public.shops
  FOR UPDATE USING (public.is_shop_owner(id))
  WITH CHECK (public.is_shop_owner(id));

-- shop_members policies
CREATE POLICY "shop_members_select" ON public.shop_members
  FOR SELECT USING (user_id = auth.uid() OR public.is_shop_member(shop_id));

CREATE POLICY "shop_members_insert_owner" ON public.shop_members
  FOR INSERT WITH CHECK (
    public.is_shop_owner(shop_id)
    OR (
      user_id = auth.uid()
      AND EXISTS (
        SELECT 1 FROM public.shops s
        WHERE s.id = shop_id AND s.owner_user_id = auth.uid()
      )
    )
  );

CREATE POLICY "shop_members_update_owner" ON public.shop_members
  FOR UPDATE USING (public.is_shop_owner(shop_id))
  WITH CHECK (public.is_shop_owner(shop_id));

-- customers policies
CREATE POLICY "customers_select_shop" ON public.customers
  FOR SELECT USING (public.is_shop_member(shop_id));

CREATE POLICY "customers_insert_shop" ON public.customers
  FOR INSERT WITH CHECK (public.is_shop_member(shop_id));

CREATE POLICY "customers_update_shop" ON public.customers
  FOR UPDATE USING (public.is_shop_member(shop_id))
  WITH CHECK (public.is_shop_member(shop_id));

-- ledger_entries policies (no DELETE policy; UPDATE only allows voiding via trigger)
CREATE POLICY "ledger_select_shop" ON public.ledger_entries
  FOR SELECT USING (public.is_shop_member(shop_id));

CREATE POLICY "ledger_insert_shop" ON public.ledger_entries
  FOR INSERT WITH CHECK (public.is_shop_member(shop_id));

CREATE POLICY "ledger_void_shop" ON public.ledger_entries
  FOR UPDATE USING (public.is_shop_member(shop_id))
  WITH CHECK (public.is_shop_member(shop_id) AND is_voided = true);

-- items policies
CREATE POLICY "items_all_shop" ON public.items
  FOR ALL USING (public.is_shop_member(shop_id))
  WITH CHECK (public.is_shop_member(shop_id));

-- stock_movements policies
CREATE POLICY "stock_movements_select_shop" ON public.stock_movements
  FOR SELECT USING (public.is_shop_member(shop_id));

CREATE POLICY "stock_movements_insert_shop" ON public.stock_movements
  FOR INSERT WITH CHECK (public.is_shop_member(shop_id));

-- sales policies
CREATE POLICY "sales_select_shop" ON public.sales
  FOR SELECT USING (public.is_shop_member(shop_id));

CREATE POLICY "sales_insert_shop" ON public.sales
  FOR INSERT WITH CHECK (public.is_shop_member(shop_id));

CREATE POLICY "sales_update_shop" ON public.sales
  FOR UPDATE USING (public.is_shop_member(shop_id))
  WITH CHECK (public.is_shop_member(shop_id));

-- sale_lines policies
CREATE POLICY "sale_lines_select_shop" ON public.sale_lines
  FOR SELECT USING (public.is_shop_member(shop_id));

CREATE POLICY "sale_lines_insert_shop" ON public.sale_lines
  FOR INSERT WITH CHECK (public.is_shop_member(shop_id));

-- suppliers policies
CREATE POLICY "suppliers_all_shop" ON public.suppliers
  FOR ALL USING (public.is_shop_member(shop_id))
  WITH CHECK (public.is_shop_member(shop_id));

-- purchases policies
CREATE POLICY "purchases_all_shop" ON public.purchases
  FOR ALL USING (public.is_shop_member(shop_id))
  WITH CHECK (public.is_shop_member(shop_id));

-- purchase_lines policies
CREATE POLICY "purchase_lines_all_shop" ON public.purchase_lines
  FOR ALL USING (public.is_shop_member(shop_id))
  WITH CHECK (public.is_shop_member(shop_id));

-- expenses policies
CREATE POLICY "expenses_all_shop" ON public.expenses
  FOR ALL USING (public.is_shop_member(shop_id))
  WITH CHECK (public.is_shop_member(shop_id));

-- pending_actions policies
CREATE POLICY "pending_actions_all_shop" ON public.pending_actions
  FOR ALL USING (public.is_shop_member(shop_id))
  WITH CHECK (public.is_shop_member(shop_id));

-- audit_log policies (append-only)
CREATE POLICY "audit_log_select_shop" ON public.audit_log
  FOR SELECT USING (public.is_shop_member(shop_id));

CREATE POLICY "audit_log_insert_shop" ON public.audit_log
  FOR INSERT WITH CHECK (public.is_shop_member(shop_id));

-- distributor_orders policies (placeholder)
CREATE POLICY "distributor_orders_all_shop" ON public.distributor_orders
  FOR ALL USING (public.is_shop_member(shop_id))
  WITH CHECK (public.is_shop_member(shop_id));
